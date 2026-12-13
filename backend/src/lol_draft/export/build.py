# Only aggregates may ship; the privacy floor forbids dates, one-game rates and fine map cells
# (docs/decisions.md, core/floor.py).

import logging
import os
import tempfile
from collections import Counter
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING, Any

from pydantic import BaseModel

from lol_draft.core.evidence import Rate
from lol_draft.core.floor import GRID, MIN_CELL, MIN_GAMES, keep_group, one_game
from lol_draft.core.rules import EXPORT_VERSION
from lol_draft.core.windows import TEAM_SEP, is_derived, is_last
from lol_draft.dao import app_schema
from lol_draft.dao.build_store import known_ids, write
from lol_draft.dao.engine import connect
from lol_draft.export import answers as catalog
from lol_draft.export import counters
from lol_draft.export.check import (
    LISTS,
    SEASON,
    Finding,
    Known,
    _games,
    combo_leak,
    combos,
    range_one_off,
    scan,
    settle_cells,
)
from lol_draft.schemas.enums import Feature, MapKind
from lol_draft.schemas.reference import Evaluation
from lol_draft.services import (
    draft_habits,
    economy,
    fearless,
    jungle,
    maps,
    matchup,
    objectives,
    players,
    reads,
    reference,
    rows,
)
from lol_draft.services.rows import PARTS, SIDE_PARTS, WHOLE, Part

if TYPE_CHECKING:
    from sqlalchemy import Connection, Engine

    from lol_draft.schemas.catalog import Filters, TeamEntry


def _hidden(unit: str) -> dict[str, Any]:
    return Rate(x=0, n=0, unit=unit, hidden=True).model_dump(mode="json")


# a rate over one game is that game; it becomes a hidden 0 of 0. A record whose games leave one
# for its hidden blue or red games gives that game away by subtraction: its parts go too.
def _no_single_games(value: object) -> object:
    if isinstance(value, dict):
        if {"x", "n", "unit"} <= value.keys():
            samples = value.get("_game_samples")
            if one_game(value["n"]) or (samples is not None and one_game(samples)):
                return _hidden(value["unit"])
            return {k: _no_single_games(v) for k, v in value.items() if k != "_game_samples"}
        sides = ("blue", "red")
        if {"games", *sides} <= value.keys():
            shown = sum(0 if one_game(value[k]["n"]) else value[k]["n"] for k in sides)
            if one_game(value["games"]["n"] - shown):
                value = {**value, **{k: _hidden(value[k]["unit"]) for k in sides}}
        return {k: _no_single_games(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_no_single_games(v) for v in value if not _one_game_line(v)]
    return value


# a player's line over one game (an int count, no rate to hide) is left out
def _one_game_line(item: object) -> bool:
    if not isinstance(item, dict) or not {"role", "name"} <= item.keys():
        return False
    games = item.get("games")
    return isinstance(games, int) and one_game(games)


def _hide_wins(body: dict[str, Any], won: str) -> None:
    for name in LISTS:
        for c in combos(body, name):
            c[won] = _hidden(c[won]["unit"])


def _dump(model: BaseModel | None) -> object:
    if model is None:
        return None
    return _no_single_games(_game_samples(model, model.model_dump(mode="json")))


def _game_samples(source: object, dumped: object) -> object:
    if isinstance(source, Rate) and isinstance(dumped, dict):
        if source.game_samples is not None:
            return {**dumped, "_game_samples": source.game_samples}
    elif isinstance(source, BaseModel) and isinstance(dumped, dict):
        fields = type(source).model_fields
        return {
            **dumped,
            **{
                key: _game_samples(getattr(source, key), dumped[key])
                for key in fields
                if key in dumped
            },
        }
    elif isinstance(source, list) and isinstance(dumped, list):
        return [_game_samples(item, value) for item, value in zip(source, dumped, strict=True)]
    elif isinstance(source, dict) and isinstance(dumped, dict):
        return {
            **dumped,
            **{
                key: _game_samples(value, dumped[key])
                for key, value in source.items()
                if key in dumped
            },
        }
    return dumped


def _event_answer_to_drop(
    season: str, answers: dict[str, tuple[int, dict[str, Any]]]
) -> str | None:
    total = answers[season][0]
    events = [
        (w, n)
        for w, (n, _) in answers.items()
        if w != season and w.rsplit("-", 1)[-1] == season and n >= MIN_GAMES
    ]
    if one_game(total - sum(n for _, n in events)) and events:
        return min(events, key=lambda event: (event[1], event[0]))[0]
    return None


# Builder axes are team, window, opponent and part; absent string axes use "".
type Builder = Callable[[str, str, str, Part], object]
type TeamService = Callable[[Connection, str, str], BaseModel | None]


@dataclass(frozen=True, slots=True)
class Kind:
    build: Builder
    windows: bool = False  # one answer per window of the team
    last: bool = True  # also answered over a team's last-N windows (not with an opponent)
    opponents: bool = False  # one answer per other team, beside the one without
    parts: bool = False  # one answer per game of the series and per side, beside the whole window
    macro: bool = False  # with parts: per side only, counted over the team's macro rows


# feature -> (answers, suppressed markers) of one team
type TeamRows = dict[str, tuple[list[dict[str, Any]], list[dict[str, Any]]]]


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
        self.evaluation = evaluation or Evaluation(rows=[], by_step=[])
        self.rows: dict[str, list[dict[str, Any]]] = {t: [] for t in app_schema.metadata.tables}
        self.findings: list[Finding] = []
        self.ids: dict[str, str] = {}
        self.windows: dict[str, list[str]] = {}
        self.filters: dict[str, Filters] = {}
        self.nesting: dict[str, set[tuple[str, str]]] = {}
        # (team, window, part, macro) -> games: every feature with parts asks the same counts
        self.part_games: dict[tuple[str, str, Part, bool], int] = {}
        self.features: dict[str, Kind] = {
            Feature.filters: Kind(self._filters),
            Feature.players: Kind(self._players, windows=True, parts=True),
            Feature.draft_habits: Kind(
                self._draft_habits, windows=True, opponents=True, parts=True
            ),
            Feature.fearless: Kind(self._team(fearless.build), windows=True),
            Feature.objectives: Kind(
                self._macro(objectives.build), windows=True, parts=True, macro=True
            ),
            Feature.economy: Kind(self._macro(economy.build), windows=True, parts=True, macro=True),
            Feature.jungle: Kind(self._team(jungle.build), windows=True),
            **{Feature(f"maps_{kind}"): Kind(self._map(kind), windows=True) for kind in MapKind},
            Feature.matchup: Kind(self._matchup, windows=True, opponents=True, last=False),
        }

    def rows_of(self, workers: int = 1) -> dict[str, list[dict[str, Any]]]:
        ids = counters.team_ids(self.conn)
        entries = [e for e in counters.team_entries(self.conn, ids) if keep_group(e.games)]
        self.ids = {e.slug: ids[e.slug] for e in entries}
        teams = [e.slug for e in entries]
        self.windows = windows = {team: self._windows(team) for team in teams}
        self._league(entries)
        self._draft(self.ids)
        by_team = self._by_team(teams, workers)
        for feature in self.features:  # feature by feature, as one process would write them
            for team in teams:
                answers, suppressed = by_team[team][feature]
                self.rows["answers"] += answers
                self.rows["suppressed"] += suppressed
        self._drop_event_remainders()
        self._withhold_ranges()
        self.settle_combo_wins()
        self.hide_cell_leaks()
        self._manifest(windows)
        return self.rows

    # Each team's answers need only the catalog rows written before them, so teams run in worker
    # processes, each with its own build connection; one worker, or a database without a file,
    # runs here.
    def _by_team(self, teams: list[str], workers: int) -> dict[str, TeamRows]:
        path = self.conn.engine.url.database
        if workers < 2 or not path or len(teams) < 2:  # noqa: PLR2004
            return {team: self.team_rows(team) for team in teams}
        rows = self.rows
        state = (self.ids, self.windows, self.filters, rows["lineups"], rows["team_champions"])
        costliest = sorted(teams, key=lambda t: (-len(self.windows[t]), t))
        with ProcessPoolExecutor(
            min(workers, len(teams)), initializer=_open_worker, initargs=(path, state)
        ) as pool:
            return dict(zip(costliest, pool.map(_team_rows, costliest), strict=True))

    # every feature's answers and suppressed markers of one team
    def team_rows(self, team: str) -> TeamRows:
        written = self.rows["answers"], self.rows["suppressed"]
        out: TeamRows = {}
        try:
            for feature, f in self.features.items():
                self.rows["answers"], self.rows["suppressed"] = [], []
                self._feature_rows(feature, f, team)
                out[feature] = (self.rows["answers"], self.rows["suppressed"])
        finally:
            self.rows["answers"], self.rows["suppressed"] = written
        return out

    def _feature_rows(self, feature: str, f: Kind, team: str) -> None:
        teams = list(self.windows)
        for window in self.windows[team] if f.windows else [""]:
            if is_last(window) and not f.last:
                continue
            team_only = is_last(window) or not f.opponents
            others = [] if team_only else [o for o in teams if o != team]
            for opponent in ["", *others]:
                slices = SIDE_PARTS if f.macro else PARTS
                parts = (WHOLE, *slices) if f.parts and not opponent else (WHOLE,)
                for part in parts:
                    key = (team, window, opponent, part.key)
                    payload = f.build(team, window, opponent, part)
                    if payload is not None:
                        self._answer(feature, payload, key)
                    elif part != WHOLE and self._part_games(team, window, part, macro=f.macro) > 0:
                        self._suppressed(feature, key)

    # a slice with one game is kept out by the floor: a marker row (no counts) tells the API
    # "too few games" from "no games"
    def _suppressed(self, feature: str, key: tuple[str, ...]) -> None:
        names = ("team", "window", "opponent", "slice")
        self.rows["suppressed"].append({"feature": feature, **dict(zip(names, key, strict=True))})

    # key: team, window, opponent and slice, "" where the answer has none
    def _answer(self, feature: str, payload: object, key: tuple[str, ...] = ("",) * 4) -> None:
        names = ("team", "window", "opponent", "slice")
        self.rows["answers"].append(
            {"feature": feature, **dict(zip(names, key, strict=True)), "payload": payload}
        )

    def _league(self, entries: list[TeamEntry]) -> None:
        # names, slugs, icons and game counts: no rate to floor
        self.rows["catalog_teams"] = [e.model_dump(mode="json") for e in entries]
        champions = counters.champions(self.conn)
        self.rows["catalog_champions"] = [e.model_dump(mode="json") for e in champions]
        self._answer(Feature.reference, _dump(reference.build(self.conn, self.evaluation)))

    # the windows a team's answers are stored for: the meta window, all, each season or event of
    # 2+ games and each patch range the filters serve; a parent minus its published children must
    # not leave one game
    def _windows(self, team: str) -> list[str]:
        self.filters[team], served = catalog.windows_of(self.conn, self.ids[team])
        self._remainders(team)
        self.rows["catalog_windows"] += [
            {"team": team, "window": key, "games": len(games)} for key, games in served.items()
        ]
        self.rows["window_aliases"] += [
            {"team": team, "alias": a, "window": w.value}
            for w in self.filters[team].windows
            for a in w.also
        ]
        self.nesting[team] = {
            (inner, outer)
            for inner, a in served.items()
            for outer, b in served.items()
            if inner != outer and a <= b and (is_derived(inner) or is_derived(outer))
        }
        self.rows["window_nesting"] += [
            {"team": team, "inner": i, "outer": o} for i, o in sorted(self.nesting[team])
        ]
        return list(served)

    def _remainders(self, key: str) -> None:
        events = catalog.event_games(self.conn, self.ids[key])
        seasons: Counter[str] = Counter()
        for (season, _), games in events.items():
            seasons[season] += games
        parents = [("all", sum(seasons.values()), [g for g in seasons.values() if keep_group(g)])]
        parents += [
            (s, total, [g for (es, _), g in events.items() if es == s and keep_group(g)])
            for s, total in seasons.items()
        ]
        for name, total, children in parents:
            if 0 < total - sum(children) < MIN_GAMES:
                self.findings.append(Finding("answers", f"{key}/{name}", "one_game_remainder"))

    def _drop_event_remainders(self) -> None:
        grouped: dict[tuple[str, str, str, str], dict[str, tuple[int, dict[str, Any]]]] = {}
        for answer in self.rows["answers"]:
            if (n := _games(answer)) is None:
                continue
            key = (
                answer["feature"],
                answer["team"],
                answer["opponent"],
                answer["slice"],
            )
            grouped.setdefault(key, {})[answer["window"]] = (n, answer)

        dropped: set[tuple[str, str, str, str, str]] = set()
        for (feature, team, opponent, slice_), answers in grouped.items():
            for season in (w for w in answers if SEASON.match(w)):
                if window := _event_answer_to_drop(season, answers):
                    dropped.add((feature, team, window, opponent, slice_))
            counts = {w: n for w, (n, _) in answers.items()}
            for window in range_one_off(counts, self.nesting.get(team, set())):
                dropped.add((feature, team, window, opponent, slice_))

        if dropped:
            kept = []
            for answer in self.rows["answers"]:
                key = tuple(answer[k] for k in ("feature", "team", "window", "opponent", "slice"))
                if key in dropped:
                    key = tuple(answer[k] for k in ("team", "window", "opponent", "slice"))
                    self._suppressed(answer["feature"], key)
                else:
                    kept.append(answer)
            self.rows["answers"] = kept

    # A patch range whose players or draft habits answer the floor or a remainder took away is not
    # served at all, so the default window never lands on "too few games"; its filters entries say
    # why.
    def _withhold_ranges(self) -> None:
        core = [f for f in (Feature.players, Feature.draft_habits) if f in self.features]
        whole = {
            (a["feature"], a["team"], a["window"])
            for a in self.rows["answers"]
            if not a["opponent"] and not a["slice"]
        }
        gone = {
            (team, window)
            for team, windows in self.windows.items()
            for window in windows
            if is_derived(window) and any((f, team, window) not in whole for f in core)
        }
        if not gone:
            return

        def hit(row: dict[str, Any]) -> bool:
            return (row["team"], row["window"]) in gone or (row["opponent"], row["window"]) in gone

        self.rows["answers"] = [
            a for a in self.rows["answers"] if not (hit(a) and a["feature"] != Feature.filters)
        ]
        self.rows["suppressed"] = [m for m in self.rows["suppressed"] if not hit(m)]
        self.rows["catalog_windows"] = [
            w for w in self.rows["catalog_windows"] if (w["team"], w["window"]) not in gone
        ]
        self.rows["window_aliases"] = [
            a for a in self.rows["window_aliases"] if (a["team"], a["window"]) not in gone
        ]
        self.rows["window_nesting"] = [
            n
            for n in self.rows["window_nesting"]
            if (n["team"], n["inner"]) not in gone and (n["team"], n["outer"]) not in gone
        ]
        self.windows = {t: [w for w in ws if (t, w) not in gone] for t, ws in self.windows.items()}
        for answer in self.rows["answers"]:
            if answer["feature"] == Feature.filters:
                self._unlist(answer["payload"], {w for t, w in gone if t == answer["team"]})

    @staticmethod
    def _unlist(body: dict[str, Any], gone: set[str]) -> None:
        body["unavailable"] += [w for w in body["windows"] if w["value"] in gone]
        body["windows"] = [w for w in body["windows"] if w["value"] not in gone]
        if body["meta"] and body["meta"]["value"] in gone:
            body["meta"] = None

    # A combo's won record that subtraction could give for one game hides first in the game
    # slices, then in the whole window: the team's per team and window, the league's per window.
    def settle_combo_wins(self) -> None:
        groups: dict[tuple[str, str, str], list[dict[str, Any]]] = {}
        for a in self.rows["answers"]:
            habits = a["feature"] == Feature.draft_habits and not a["opponent"]
            if habits and isinstance(a["payload"], dict):
                groups.setdefault(("won", a["team"], a["window"]), []).append(a)
                groups.setdefault(("league_won", "", a["window"]), []).append(a)
        for (won, _, _), group in groups.items():
            for prefix in ("game:", ""):
                if not combo_leak([(a["slice"], a["payload"]) for a in group], won):
                    break
                for a in group:
                    if a["slice"].startswith(prefix):
                        _hide_wins(a["payload"], won)

    # a cell whose subtraction from its parts leaves one game is hidden in the parent
    def hide_cell_leaks(self) -> None:
        hidden = 0

        def hide(cell: tuple[Any, Any]) -> None:
            nonlocal hidden
            container, key = cell
            container[key] = _hidden(container[key]["unit"])
            hidden += 1

        settle_cells(self.rows["answers"], hide)
        logging.getLogger(__name__).info("cells hidden by the cell check: %d", hidden)

    def _filters(self, team: str, _window: str, _opponent: str, _part: Part) -> object:
        return _dump(self.filters[team])

    # the services read "last-10" with the team in it: "last-10@<team id>"
    def _w(self, team: str, window: str) -> str:
        return f"{window}{TEAM_SEP}{self.ids[team]}" if is_last(window) else window

    def _team(self, build: TeamService) -> Builder:
        def build_team(team: str, window: str, _opponent: str, _part: Part) -> object:
            return _dump(build(self.conn, self.ids[team], self._w(team, window)))

        return build_team

    def _macro(self, build: Callable[..., BaseModel | None]) -> Builder:
        def build_macro(team: str, window: str, _opponent: str, part: Part) -> object:
            if part != WHOLE and self._dropped(team, window, part, macro=True):
                return None
            return _dump(build(self.conn, self.ids[team], self._w(team, window), part))

        return build_macro

    # the whole game is the answer; each phase is stored beside it under "phase:<phase>", also
    # when it keeps no cell (the client greys it)
    def _map(self, kind: MapKind) -> Builder:
        def build_map(team: str, window: str, _opponent: str, _part: Part) -> object:
            found = maps.build_phases(self.conn, self.ids[team], self._w(team, window), kind)
            if found is None:
                return None
            for phase, out in found.items():
                if phase is not None:
                    key = (team, window, "", f"phase:{phase}")
                    self._answer(Feature(f"maps_{kind}"), _dump(out), key)
            return _dump(found[None])

        return build_map

    def _part_games(self, team: str, window: str, part: Part, *, macro: bool = False) -> int:
        key = (team, window, part, macro)
        if key not in self.part_games:
            self.part_games[key] = self._count_part_games(team, window, part, macro=macro)
        return self.part_games[key]

    def _count_part_games(self, team: str, window: str, part: Part, *, macro: bool) -> int:
        if macro:
            return sum(
                r["team"] == self.ids[team] and (part.side is None or r["side"] == part.side)
                for r in rows.team_rows(self.conn, self._w(team, window))
            )
        return sum(
            r.team == self.ids[team]
            for r in part.of(rows.team_games(self.conn, self._w(team, window)))
        )

    # Drop the smallest kept slice if subtraction would reveal a single game's slice.
    def _dropped(self, team: str, window: str, part: Part, *, macro: bool = False) -> bool:
        family = [p for p in PARTS if (p.game_number is None) == (part.game_number is None)]
        games = {p: self._part_games(team, window, p, macro=macro) for p in family}
        kept = {p: n for p, n in games.items() if keep_group(n)}
        if (
            one_game(self._part_games(team, window, WHOLE, macro=macro) - sum(kept.values()))
            and kept
        ):
            del kept[min(kept, key=lambda p: (kept[p], p.key))]
        return part not in kept

    def _players(self, team: str, window: str, _opponent: str, part: Part) -> object:
        if part != WHOLE and self._dropped(team, window, part):
            return None
        return _dump(players.build(self.conn, self.ids[team], self._w(team, window), part))

    # with an opponent only the target bans are stored: the route puts them into the answer
    # without one
    def _draft_habits(self, team: str, window: str, opponent: str, part: Part) -> object:
        if part != WHOLE and self._dropped(team, window, part):
            return None
        tid = self.ids[team]
        if not opponent:
            return _dump(draft_habits.build(self.conn, tid, self._w(team, window), part=part))
        oid = self.ids[opponent]
        if not keep_group(rows.pair_games(self.conn, window)[tid, oid]):
            return None
        games = rows.team_games(self.conn, window)
        return [_dump(b) for b in draft_habits.target_bans(games, tid, oid)]

    def _matchup(self, team: str, window: str, opponent: str, _part: Part) -> object:
        if not opponent or window not in self.windows[opponent]:
            return None
        lineup = [r["player"] for r in self.rows["lineups"] if r["team"] == opponent]
        comfort: dict[str, list[str]] = {p: [] for p in lineup}
        for r in self.rows["team_champions"]:
            if r["team"] == opponent and r["kind"] == "comfort" and r["player"] in comfort:
                comfort[r["player"]].append(r["champion"])
        slugs = {self.ids[team]: team, self.ids[opponent]: opponent}
        return _dump(matchup.build(self.conn, window, slugs, comfort))

    def _draft(self, teams: dict[str, str]) -> None:
        self.rows |= counters.draft_rows(self.conn, {team: key for key, team in teams.items()})

    def _manifest(self, windows: dict[str, list[str]]) -> None:
        reports = [a for a in self.rows["answers"] if a["feature"] == Feature.draft_habits]
        stored = {(a["team"], a["window"]) for a in reports}
        values = {
            "version": EXPORT_VERSION,
            **catalog.health_facts(self.conn),
            "teams": len(self.rows["catalog_teams"]),
            "seasons": catalog.seasons(self.conn),
            "windows": {t: [w for w in ws if (t, w) in stored] for t, ws in windows.items()},
            "rules": {"min_games": MIN_GAMES, "grid": GRID, "min_cell": MIN_CELL},
            "rows": {t: len(table_rows) for t, table_rows in self.rows.items() if t != "manifest"},
            "answers": len(self.rows["answers"]),
        }
        self.rows["manifest"] = [{"key": k, "value": v} for k, v in values.items()]


# worker process state: an exporter over the worker's own read-only build connection
_WORKER: dict[str, Exporter] = {}


def _open_worker(path: str, state: tuple) -> None:
    found = Exporter(connect(Path(path), read_only=True).connect())
    found.ids, found.windows, found.filters, found.rows["lineups"], found.rows["team_champions"] = (
        state
    )
    _WORKER["exporter"] = found


def _team_rows(team: str) -> TeamRows:
    return _WORKER["exporter"].team_rows(team)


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
        with build.connect() as conn:
            try:
                found = Exporter(conn, evaluation)
                answers = found.rows_of(workers)
            finally:
                reads.clear()
        counts = write(answers, tmp, app_schema.metadata, zstd=True)
        app = connect(tmp, read_only=True)
        try:
            issues = found.findings + scan(app, known, workers)
        finally:
            app.dispose()
        if not issues:
            tmp.replace(out)
        return Manifest(answers=counts["answers"], rows=counts, issues=tuple(issues))
    finally:
        tmp.unlink(missing_ok=True)
