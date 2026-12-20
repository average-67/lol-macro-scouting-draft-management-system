# Only aggregates may ship: no GRID files, IDs or fine map cells (docs/decisions.md).

import json
import logging
import math
import os
import resource
import tempfile
import time
from collections.abc import Callable, Generator
from concurrent.futures import ProcessPoolExecutor
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING, Any

from pydantic import BaseModel

from lol_draft.core.floor import GRID
from lol_draft.core.part import WHOLE, Part
from lol_draft.core.rules import EXPORT_VERSION, SERVED
from lol_draft.core.windows import is_last, team_last_key
from lol_draft.dao import app_schema, run_cache
from lol_draft.dao.answers import WHOLE_KEY, AnswerKey
from lol_draft.dao.app_schema import pack
from lol_draft.dao.build_reads import Sources, seasons, team_rows
from lol_draft.dao.build_store import known_ids, write
from lol_draft.dao.engine import BUILD_LIMIT, connect
from lol_draft.export import answers as catalog
from lol_draft.export import counters
from lol_draft.export.leak.payload import Finding, Known
from lol_draft.export.leak.scan import scan
from lol_draft.export.plan import SHAPES, Plan, Shape, keys
from lol_draft.schemas.enums import Feature, MapKind
from lol_draft.schemas.evaluation import Evaluation, TestNote
from lol_draft.services import (
    accuracy,
    draft_habits,
    economy,
    flags,
    history,
    maps,
    matchup,
    objectives,
    players,
    replay,
    rows,
)
from lol_draft.services.draft import counter_rows

if TYPE_CHECKING:
    from sqlalchemy import Connection, Engine

    from lol_draft.schemas.catalog import Filters, TeamEntry


log = logging.getLogger("lol_draft.export")

# a last-N window is read again for every team, whatever its games: measured at about this
# many games of reads per answer
LAST_WEIGHT = 240


# one INFO line per export phase with its wall seconds and the process's peak memory so far
@contextmanager
def phase(name: str) -> Generator[None]:
    start = time.perf_counter()
    try:
        yield
    finally:
        peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024
        log.info("phase %s %.1f s, peak %d MB", name, time.perf_counter() - start, peak)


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


# feature -> the answers of one team
type TeamRows = dict[str, list[dict[str, Any]]]


@dataclass(frozen=True, slots=True)
class Manifest:
    answers: int
    rows: dict[str, int]  # count per app table
    issues: tuple[Finding, ...]

    @property
    def findings(self) -> int:
        return len(self.issues)


def same_output(build: Path, out: Path) -> bool:
    return build.resolve() == out.resolve() or (
        build.exists() and out.exists() and build.samefile(out)
    )


class Exporter:
    def __init__(self, conn: Connection, evaluation: Evaluation | None = None) -> None:
        self.conn = conn
        # without an evaluation (tests only) each served test says what the answers state
        self.evaluation = evaluation or Evaluation(
            rows=[],
            by_step=[],
            tests=[TestNote(key=k, evidence=e) for k, e in SERVED.items()],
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
        self.kept: dict[tuple[Feature, str, str], Any] = {}
        self.team_window_rows: dict[tuple[str, str, bool], list[Any]] = {}
        builders: dict[Feature, Builder] = {
            Feature.filters: self._filters,
            Feature.players: self._players,
            Feature.habits: self._draft_habits,
            Feature.objectives: self._macro(Feature.objectives, objectives.build),
            Feature.economy: self._macro(Feature.economy, economy.build),
            Feature.flags: self._flags,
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
            ids = counters.team_ids(self.conn)
            entries = counters.team_entries(self.conn, ids)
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
            by_team = self._by_team(teams, workers)
        for feature in self.features:  # feature by feature, as one process would write them
            for team in teams:
                self.rows["answers"] += by_team[team][feature]
        self._replays(teams)
        self._manifest(windows)
        return self.rows

    # Each answer needs only the catalog rows written before it, so the work runs in worker
    # processes, each with its own build connection; one worker, or a database without a file,
    # runs here. A task is one window for a group of teams: its reads are made once, kept for
    # the group and dropped after it, so a worker holds one window at a time and the peak memory
    # does not grow with the windows. Tasks start largest first; a big window is split by team.
    def _by_team(self, teams: list[str], workers: int) -> dict[str, TeamRows]:
        path = self.conn.engine.url.database
        if workers < 2 or not path or len(teams) < 2:  # noqa: PLR2004
            return {team: self._timed(team) for team in teams}
        tables = self.rows
        plan = Plan(
            self.ids,
            self.windows,
            self.filters,
            tables["lineups"],
            tables["team_champions"],
            self.series,
            self.replayed,
            Sources.chosen,
        )
        found: dict[str, TeamRows] = {team: {f: [] for f in self.features} for team in teams}
        order: dict[tuple[str, str], list[tuple[int, dict[str, Any]]]] = {}
        tasks = self._tasks(teams, workers)
        with ProcessPoolExecutor(workers, initializer=_open_worker, initargs=(path, plan)) as pool:
            for (window, _), (rows_, seconds) in zip(
                tasks, pool.map(_window_rows, tasks), strict=True
            ):
                log.info("job window %s: %.1f s", window, seconds)
                for team, by_feature in rows_.items():
                    for feature, tagged in by_feature.items():
                        order[team, feature] = [*order.get((team, feature), []), *tagged]
        for (team, feature), tagged in order.items():
            found[team][feature] = [row for _, row in sorted(tagged, key=lambda t: t[0])]
        return found

    # (window, teams) tasks, heaviest first. A (team, window) weighs its answers times its games:
    # the reads of a window grow with its games and every answer asks for them again.
    def _tasks(self, teams: list[str], workers: int) -> list[tuple[str, tuple[str, ...]]]:
        games = {(r["team"], r["window"]): r["games"] for r in self.rows["catalog_windows"]}
        everyone = list(self.windows)
        weight: dict[str, dict[str, int]] = {}
        for team in teams:
            for window in self.windows[team]:
                answers = sum(
                    sum(1 for _ in keys(f.shape, team, [window], everyone))
                    for f in self.features.values()
                    if f.shape.windows
                )
                size = LAST_WEIGHT if is_last(window) else games.get((team, window), 0) + 1
                weight.setdefault(window, {})[team] = answers * size
        cap = sum(sum(w.values()) for w in weight.values()) / (4 * workers)
        tasks: list[tuple[int, str, tuple[str, ...]]] = []
        for window, by_team in weight.items():
            chunks = max(1, math.ceil(sum(by_team.values()) / cap))
            groups: list[list[str]] = [[] for _ in range(chunks)]
            load = [0] * chunks
            for team in sorted(by_team, key=lambda t: (-by_team[t], t)):
                k = load.index(min(load))
                groups[k].append(team)
                load[k] += by_team[team]
            tasks += [(w, window, tuple(sorted(g))) for w, g in zip(load, groups, strict=True) if g]
        tasks.sort(key=lambda t: (-t[0], t[1], t[2]))
        return [("", tuple(teams)), *((window, group) for _, window, group in tasks)]

    def _log_job(self, team: str, seconds: float) -> None:
        log.info("job %s cost %d: %.1f s", team, len(self.windows[team]), seconds)

    # a task's reads are dropped when it is done; the next one reads another window
    def drop_reads(self) -> None:
        run_cache.clear()
        self.part_games.clear()
        self.team_window_rows.clear()
        self.kept.clear()

    def _timed(self, team: str) -> TeamRows:
        start = time.perf_counter()
        out = {f: [row for _, row in tagged] for f, tagged in self.team_rows(team).items()}
        self._log_job(team, time.perf_counter() - start)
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
            self.kept.clear()
            run_cache.end_team()  # window reads stay for the next team; its own last-N reads go
        return out

    # key: team, window, opponent and slice, "" where the answer has none
    def _answer(self, feature: str, payload: object, key: AnswerKey = WHOLE_KEY) -> None:
        # one zstd frame at once: the answers of 44 teams as dicts are over 4 GB
        frame = pack(json.dumps(payload))
        self.rows["answers"].append({"feature": feature, **key.cuts(), "payload": frame})

    def _league(self, entries: list[TeamEntry]) -> None:
        # names, slugs, icons and game counts
        self.rows["catalog_teams"] = [e.model_dump(mode="json") for e in entries]
        champions = counters.champions(self.conn)
        self.rows["catalog_champions"] = [e.model_dump(mode="json") for e in champions]
        self.rows["champion_presence"] = counters.presence(self.conn)
        self._answer(Feature.accuracy, _dump(accuracy.build(self.evaluation)))

    # the windows a team's answers are stored for: the meta window, all, each season or event and
    # each patch range and last-N the filters serve
    def _windows(self, team: str) -> list[str]:
        self.filters[team], served = catalog.windows_of(self.conn, self.ids[team])
        self.rows["catalog_windows"] += [
            {"team": team, "window": key, "games": len(games)} for key, games in served.items()
        ]
        self.rows["window_aliases"] += [
            {"team": team, "alias": a, "window": w.value}
            for w in self.filters[team].windows
            for a in w.also
        ]
        return list(served)

    def _filters(self, team: str, _window: str, _opponent: str, _part: Part) -> object:
        return _dump(self.filters[team])

    # the services read "last-10" with the team in it: "last-10@<team id>"
    def _w(self, team: str, window: str) -> str:
        return team_last_key(window, self.ids[team]) if is_last(window) else window

    def _macro(self, feature: Feature, build: Callable[..., BaseModel | None]) -> Builder:
        def build_macro(team: str, window: str, _opponent: str, part: Part) -> object:
            if part != WHOLE and self._empty(team, window, part, macro=True):
                return None
            return _dump(
                self._kept(
                    feature,
                    team,
                    window,
                    part,
                    build(self.conn, self.ids[team], self._w(team, window), part),
                )
            )

        return build_macro

    # the whole game is the answer; each phase is stored beside it under "phase:<phase>", also
    # when it keeps no cell (the client greys it)
    def _map(self, kind: MapKind) -> Builder:
        def build_map(team: str, window: str, _opponent: str, _part: Part) -> object:
            found = maps.build_phases(self.conn, self.ids[team], self._w(team, window), kind)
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
            tid, w = self.ids[team], self._w(team, window)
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
        found = players.build(self.conn, self.ids[team], self._w(team, window), part)
        return _dump(self._kept(Feature.players, team, window, part, found))

    def _draft_habits(self, team: str, window: str, _opponent: str, part: Part) -> object:
        if part != WHOLE and self._empty(team, window, part):
            return None
        found = draft_habits.build(self.conn, self.ids[team], self._w(team, window), part)
        return _dump(self._kept(Feature.habits, team, window, part, found))

    # the whole-window answers the flags are gathered from, kept until the team's answers are done
    def _kept[T: BaseModel | None](
        self, feature: Feature, team: str, window: str, part: Part, found: T
    ) -> T:
        if part == WHOLE and found is not None:
            self.kept[feature, team, window] = found
        return found

    def _flags(self, team: str, window: str, _opponent: str, _part: Part) -> object:
        got = self.kept.get
        habits_ = got((Feature.habits, team, window))
        economy_ = got((Feature.economy, team, window))
        objectives_ = got((Feature.objectives, team, window))
        players_ = got((Feature.players, team, window))
        if habits_ is None or economy_ is None or objectives_ is None or players_ is None:
            return None
        w = self._w(team, window)
        measures = flags.measure_lines(habits_, economy_, objectives_, players_)
        return _dump(flags.gather(rows.team_games(self.conn, w), self.ids[team], measures))

    def _matchup(self, team: str, window: str, opponent: str, _part: Part) -> object:
        if not opponent or window not in self.windows[opponent]:
            return None
        lineup = [r["player"] for r in self.rows["lineups"] if r["team"] == opponent]
        comfort: dict[str, list[str]] = {p: [] for p in lineup}
        for r in self.rows["team_champions"]:
            if r["team"] == opponent and r["kind"] == "comfort" and r["player"] in comfort:
                comfort[r["player"]].append(r["champion"])
        slugs = {self.ids[team]: team, self.ids[opponent]: opponent}
        w = team_last_key(window, *slugs) if is_last(window) else window
        return _dump(matchup.build(self.conn, w, slugs, comfort))

    # per team: the index in no slice and each series under its key; written once, in the parent
    def _replays(self, teams: list[str]) -> None:
        by_team = self.replays.build()
        for team in teams:
            found = by_team.get(self.ids[team])
            if not found:
                continue
            self._answer(Feature.replay, _dump(replay.index(found)), AnswerKey.of(team, ""))
            for key, out in sorted(found.items()):
                self._answer(Feature.replay, _dump(out), AnswerKey.for_series(team, key))

    def _history(self, team: str, window: str, _opponent: str, _part: Part) -> object:
        names = history.Names({t: s for s, t in self.ids.items()}, self.series, self.replayed)
        return _dump(history.build(self.conn, self.ids[team], self._w(team, window), names))

    def _draft(self, teams: dict[str, str]) -> None:
        by_id = {team: key for key, team in teams.items()}
        self.rows |= counter_rows.draft_rows(self.conn, by_id)
        self.rows["team_goals"] = counters.goal_rows(self.conn, by_id)

    def _manifest(self, windows: dict[str, list[str]]) -> None:
        reports = [a for a in self.rows["answers"] if a["feature"] == Feature.habits]
        stored = {(a["team"], a["window"]) for a in reports}
        values = {
            "version": EXPORT_VERSION,
            **catalog.health_facts(self.conn),
            "teams": len(self.rows["catalog_teams"]),
            "seasons": seasons(self.conn),
            "windows": {t: [w for w in ws if (t, w) in stored] for t, ws in windows.items()},
            "rules": {"grid": GRID},
            "rows": {t: len(table_rows) for t, table_rows in self.rows.items() if t != "manifest"},
            "answers": len(self.rows["answers"]),
        }
        self.rows["manifest"] = [{"key": k, "value": v} for k, v in values.items()]


# worker process state: an exporter over the worker's own read-only build connection
_WORKER: dict[str, Exporter] = {}


def _open_worker(path: str, plan: Plan) -> None:
    Sources.use(plan.sources)
    _WORKER["exporter"] = Exporter.with_plan(
        connect(Path(path), read_only=True, limit=BUILD_LIMIT).connect(), plan
    )


def _window_rows(
    task: tuple[str, tuple[str, ...]],
) -> tuple[dict[str, dict[str, list[tuple[int, dict[str, Any]]]]], float]:
    window, teams = task
    start = time.perf_counter()
    exporter = _WORKER["exporter"]
    try:
        out = {team: exporter.team_rows(team, frozenset({window})) for team in teams}
    finally:
        exporter.drop_reads()
    return out, time.perf_counter() - start


# written beside `out` and moved into place only when the leak scan finds nothing, so a leaking
# database never sits where a deploy would pick it up
def run(
    build: Engine, out: Path, evaluation: Evaluation | None = None, workers: int = 1
) -> Manifest:
    if build.url.database and same_output(Path(build.url.database), out):
        msg = "export output must not replace the build database"
        raise ValueError(msg)
    out.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(prefix=f".{out.name}.", suffix=".tmp", dir=out.parent)
    tmp = Path(name)
    os.close(fd)
    try:
        tmp.unlink()  # DuckDB creates its own database file.
        known = Known(*known_ids(build))
        with phase("rows"), build.connect() as conn:
            try:
                found = Exporter(conn, evaluation)
                answers = found.rows_of(workers)
            finally:
                run_cache.clear()
        with phase("write"):
            counts = write(answers, tmp, app_schema.metadata)
        answers.clear()  # the scan reads the written file; the rows would stay held beside it
        app = connect(tmp, read_only=True)
        try:
            with phase("scan"):
                issues = scan(app, known, workers)
        finally:
            app.dispose()
        if not issues:
            tmp.replace(out)
        return Manifest(answers=counts["answers"], rows=counts, issues=tuple(issues))
    finally:
        tmp.unlink(missing_ok=True)
