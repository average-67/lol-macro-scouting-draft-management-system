import json
import logging
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from lol_draft.core.floor import GRID
from lol_draft.core.part import WHOLE, Part
from lol_draft.core.rules import EXPORT_VERSION, served
from lol_draft.dao import app_schema, run_cache
from lol_draft.dao.answers import WHOLE_KEY, AnswerKey
from lol_draft.dao.app_schema import pack
from lol_draft.dao.build_reads.kept import seasons
from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.build_reads.units import team_rows
from lol_draft.export import answer_rows, catalog_rows, window_jobs
from lol_draft.export.layout import SHAPES, Shape, keys
from lol_draft.export.phase import phase
from lol_draft.schemas.enums import CheckKey, Feature, MapKind
from lol_draft.schemas.evaluation import Evaluation, TestNote
from lol_draft.services import (
    accuracy,
    champions,
    draft_habits,
    economy,
    history,
    items,
    maps,
    matchup,
    objectives,
    players,
    replay,
    rows,
)
from lol_draft.services.draft import counter_rows

if TYPE_CHECKING:
    from pydantic import BaseModel
    from sqlalchemy import Connection

    from lol_draft.export.window_jobs import Plan, TeamRows
    from lol_draft.schemas.catalog import Filters, TeamRow


log = logging.getLogger("lol_draft.export")


def _dump(model: BaseModel | None) -> object:
    if model is None:
        return None
    return model.model_dump(mode="json")


# Builder axes are team, window, opponent and part; absent string axes use "".
type Builder = Callable[[str, str, str, Part], object]


@dataclass(frozen=True, slots=True)
class FeatureBuild:
    build: Builder
    shape: Shape


class Exporter:
    def __init__(self, conn: Connection, evaluation: Evaluation | None = None) -> None:
        self.conn = conn
        # without an evaluation (tests only) each served test says what the answers state
        self.evaluation = evaluation or Evaluation(
            rows=[],
            by_step=[],
            tests=[TestNote(key=k, evidence=e) for k, e in served(Sources.chosen).items()],
        )
        self.rows: dict[str, list[dict[str, Any]]] = {t: [] for t in app_schema.metadata.tables}
        self.ids: dict[str, str] = {}
        self.windows: dict[str, list[str]] = {}
        self.series: dict[str, str] = {}  # series (GRID id) -> its `date-team-team` key
        self.replayed: frozenset[str] = frozenset()
        self.replays = replay.Replays([], {}, {})
        self.filters: dict[str, Filters] = {}
        # (team, window, part, macro) -> games: every feature with parts asks the same counts
        self.part_games: dict[tuple[str, str, Part, bool], int] = {}
        self.team_window_rows: dict[tuple[str, str, bool], list[Any]] = {}
        builders: dict[Feature, Builder] = {
            Feature.filters: self._filters,
            Feature.players: self._players,
            Feature.champions: self._whole(champions.build),
            Feature.items: self._whole(items.build),
            Feature.habits: self._draft_habits,
            Feature.objectives: self._macro(objectives.build),
            Feature.economy: self._macro(economy.build),
            **{Feature(f"maps_{kind}"): self._map(kind) for kind in MapKind},
            Feature.matchup: self._matchup,
            Feature.history: self._history,
        }
        self.features: dict[Feature, FeatureBuild] = {
            f: FeatureBuild(builders[f], s) for f, s in SHAPES.items()
        }

    # a worker's exporter: the catalog rows of the parent, its own connection
    @classmethod
    def with_plan(cls, conn: Connection, plan: Plan) -> Exporter:
        found = cls(conn)
        found.ids, found.windows, found.filters = plan.ids, plan.windows, plan.filters
        found.series, found.replayed = plan.series, plan.replayed
        found.rows["lineups"], found.rows["team_champions"] = plan.lineups, plan.champions
        return found

    def rows_of(self, workers: int = 1) -> dict[str, list[dict[str, Any]]]:
        with phase("catalog"):
            ids = catalog_rows.team_ids(self.conn)
            entries = catalog_rows.team_entries(self.conn, ids)
            self.ids = {e.slug: ids[e.slug] for e in entries}
            teams = [e.slug for e in entries]
            self.windows = windows = {team: self._windows(team) for team in teams}
            self._league(entries)
            by_id = {t: s for s, t in self.ids.items()}
            self.series = history.series_keys(self.conn, by_id)
            self.replays = replay.Replays(self.evaluation.replay, by_id, self.series)
            self.replayed = self.replays.replayed()
        with phase("draft counters"):
            self._draft(self.ids)
        with phase("teams"):
            by_team = window_jobs.by_team(self, teams, workers)
        for feature in self.features:  # feature by feature, as one process would write them
            for team in teams:
                self.rows["answers"] += by_team[team][feature]
        self._replays(teams)
        self._manifest(windows)
        return self.rows

    # a task's reads are dropped when it is done; the next one reads another window
    def drop_reads(self) -> None:
        run_cache.clear()
        self.part_games.clear()
        self.team_window_rows.clear()

    def timed(self, team: str) -> TeamRows:
        start = time.perf_counter()
        out = {f: [row for _, row in tagged] for f, tagged in self.team_rows(team).items()}
        seconds = time.perf_counter() - start
        log.info("job %s cost %d: %.1f s", team, len(self.windows[team]), seconds)
        return out

    # every feature's answers of one team (of the given windows only), each with its place in
    # the order of the team's keys so that the pieces from different workers join in that order
    def team_rows(
        self, team: str, only: frozenset[str] | None = None
    ) -> dict[str, list[tuple[int, dict[str, Any]]]]:
        written = self.rows["answers"]
        out: dict[str, list[tuple[int, dict[str, Any]]]] = {}
        try:
            for feature, f in self.features.items():
                self.rows["answers"] = []
                tagged: list[tuple[int, dict[str, Any]]] = []
                for place, (key, part) in enumerate(
                    keys(f.shape, team, self.windows[team], list(self.windows))
                ):
                    if only is not None and key.window not in only:
                        continue
                    payload = f.build(team, key.window, key.opponent, part)
                    if payload is not None:
                        self._answer(feature, payload, key)
                    tagged += [(place, row) for row in self.rows["answers"]]
                    self.rows["answers"] = []
                out[feature] = tagged
        finally:
            self.rows["answers"] = written
        return out

    # key: team, window, opponent and slice, "" where the answer has none
    def _answer(self, feature: str, payload: object, key: AnswerKey = WHOLE_KEY) -> None:
        # one zstd frame at once: the answers of 44 teams as dicts are over 4 GB
        frame = pack(json.dumps(payload))
        self.rows["answers"].append({"feature": feature, **key.cuts(), "payload": frame})

    def _league(self, entries: list[TeamRow]) -> None:
        # names, slugs, icons and game counts
        self.rows["catalog_teams"] = [e.model_dump(mode="json") for e in entries]
        champion_rows = catalog_rows.champions(self.conn)
        self.rows["catalog_champions"] = [e.model_dump(mode="json") for e in champion_rows]
        self.rows["champion_presence"] = catalog_rows.presence(self.conn)
        self._answer(Feature.accuracy, _dump(accuracy.build(self.evaluation)))

    # the windows a team's answers are stored for: the meta window, all, each season or event and
    # each patch range the filters serve
    def _windows(self, team: str) -> list[str]:
        self.filters[team], served_windows = answer_rows.windows_of(self.conn, self.ids[team])
        self.rows["catalog_windows"] += [
            {"team": team, "window": key, "games": len(games)}
            for key, games in served_windows.items()
        ]
        self.rows["window_aliases"] += [
            {"team": team, "alias": a, "window": w.value}
            for w in self.filters[team].windows
            for a in w.also
        ]
        return list(served_windows)

    def _filters(self, team: str, _window: str, _opponent: str, _part: Part) -> object:
        return _dump(self.filters[team])

    def _macro(self, build: Callable[..., BaseModel | None]) -> Builder:
        def build_macro(team: str, window: str, _opponent: str, part: Part) -> object:
            if part != WHOLE and self._empty(team, window, part, macro=True):
                return None
            return _dump(build(self.conn, self.ids[team], window, part))

        return build_macro

    # one answer per window, with no slice
    def _whole(self, build: Callable[[Connection, str, str], BaseModel | None]) -> Builder:
        def build_whole(team: str, window: str, _opponent: str, _part: Part) -> object:
            return _dump(build(self.conn, self.ids[team], window))

        return build_whole

    # the whole game is the answer; each phase is stored beside it under "phase:<phase>", also
    # when it keeps no cell (the client greys it)
    def _map(self, kind: MapKind) -> Builder:
        def build_map(team: str, window: str, _opponent: str, _part: Part) -> object:
            found = maps.build_phases(self.conn, self.ids[team], window, kind)
            if found is None:
                return None
            for stage, out in found.items():
                if stage is not None:
                    key = AnswerKey.of(team, window, phase=stage)
                    self._answer(Feature(f"maps_{kind}"), _dump(out), key)
            return _dump(found[None])

        return build_map

    def _part_games(self, team: str, window: str, part: Part, *, macro: bool = False) -> int:
        key = (team, window, part, macro)
        if key not in self.part_games:
            self.part_games[key] = self._count_part_games(team, window, part, macro=macro)
        return self.part_games[key]

    # a part is counted over the team's own rows, read once per window: the window holds every
    # team's rows and each team asks for up to seven parts of it
    def _count_part_games(self, team: str, window: str, part: Part, *, macro: bool) -> int:
        key = (team, window, macro)
        if key not in self.team_window_rows:
            tid, w = self.ids[team], window
            self.team_window_rows[key] = (
                [r for r in team_rows(self.conn, w) if r["team"] == tid]
                if macro
                else [r for r in rows.team_games(self.conn, w) if r.team == tid]
            )
        mine = self.team_window_rows[key]
        if macro:
            return sum(part.side is None or r["side"] == part.side for r in mine)
        return len(part.of(mine))

    def _empty(self, team: str, window: str, part: Part, *, macro: bool = False) -> bool:
        return self._part_games(team, window, part, macro=macro) == 0

    def _players(self, team: str, window: str, _opponent: str, part: Part) -> object:
        if part != WHOLE and self._empty(team, window, part):
            return None
        return _dump(players.build(self.conn, self.ids[team], window, part))

    def _draft_habits(self, team: str, window: str, _opponent: str, part: Part) -> object:
        if part != WHOLE and self._empty(team, window, part):
            return None
        return _dump(draft_habits.build(self.conn, self.ids[team], window, part))

    # the team's own key, or another name for one: each team names a window's games its own way
    def _has(self, team: str, window: str) -> bool:
        also = (a for w in self.filters[team].windows for a in w.also)
        return window in self.windows[team] or window in also

    def _matchup(self, team: str, window: str, opponent: str, _part: Part) -> object:
        if not opponent or not self._has(opponent, window):
            return None
        lineup = [r["player"] for r in self.rows["lineups"] if r["team"] == opponent]
        comfort: dict[str, list[str]] = {p: [] for p in lineup}
        for r in self.rows["team_champions"]:
            if r["team"] == opponent and r["kind"] == "comfort" and r["player"] in comfort:
                comfort[r["player"]].append(r["champion"])
        slugs = {self.ids[team]: team, self.ids[opponent]: opponent}
        return _dump(matchup.build(self.conn, window, slugs, comfort))

    # per team: each series under its key; written once, in the parent
    def _replays(self, teams: list[str]) -> None:
        by_team = self.replays.build()
        for team in teams:
            found = by_team.get(self.ids[team])
            if not found:
                continue
            for key, out in sorted(found.items()):
                self._answer(Feature.replay, _dump(out), AnswerKey.for_series(team, key))

    def _history(self, team: str, window: str, _opponent: str, _part: Part) -> object:
        names = history.Names({t: s for s, t in self.ids.items()}, self.series, self.replayed)
        return _dump(history.build(self.conn, self.ids[team], window, names))

    def _draft(self, teams: dict[str, str]) -> None:
        by_id = {team: key for key, team in teams.items()}
        win_draft = next(t for t in self.evaluation.tests if t.key == CheckKey.win_draft)
        self.rows |= counter_rows.draft_rows(self.conn, by_id, win_draft=win_draft)
        self.rows["team_goals"] = catalog_rows.goal_rows(self.conn, by_id)

    def _manifest(self, windows: dict[str, list[str]]) -> None:
        reports = [a for a in self.rows["answers"] if a["feature"] == Feature.habits]
        stored = {(a["team"], a["window"]) for a in reports}
        values = {
            "version": EXPORT_VERSION,
            **answer_rows.health_facts(self.conn),
            "teams": len(self.rows["catalog_teams"]),
            "seasons": seasons(self.conn),
            "windows": {t: [w for w in ws if (t, w) in stored] for t, ws in windows.items()},
            "rules": {"grid": GRID},
            "rows": {t: len(table_rows) for t, table_rows in self.rows.items() if t != "manifest"},
            "answers": len(self.rows["answers"]),
        }
        self.rows["manifest"] = [{"key": k, "value": v} for k, v in values.items()]
