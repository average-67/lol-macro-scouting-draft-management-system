# Only aggregates may ship; the privacy floor forbids dates, one-game rates and fine map cells
# (docs/decisions.md, core/floor.py).

import logging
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

from lol_draft.core.floor import GRID, MIN_CELL, MIN_GAMES, keep_group
from lol_draft.core.part import WHOLE, Part
from lol_draft.core.rules import EXPORT_VERSION, SERVED
from lol_draft.core.share import shared
from lol_draft.core.windows import is_derived, is_last, team_last_key
from lol_draft.dao import app_schema, run_cache
from lol_draft.dao.answers import WHOLE_KEY, AnswerKey
from lol_draft.dao.build_reads import seasons, team_rows
from lol_draft.dao.build_store import known_ids, write
from lol_draft.dao.engine import BUILD_LIMIT, connect
from lol_draft.export import answers as catalog
from lol_draft.export import counters
from lol_draft.export.leak.payload import Finding, Known
from lol_draft.export.leak.scan import scan
from lol_draft.export.plan import SHAPES, Plan, Shape, keys
from lol_draft.export.privacy.relations import dropped
from lol_draft.export.privacy.settle import CORE, no_single_games, settle
from lol_draft.schemas.enums import Feature, MapKind
from lol_draft.schemas.reference import Evaluation, TestNote
from lol_draft.services import (
    draft_habits,
    economy,
    maps,
    matchup,
    objectives,
    players,
    reference,
    rows,
)
from lol_draft.services.draft import counter_rows

if TYPE_CHECKING:
    from sqlalchemy import Connection, Engine

    from lol_draft.schemas.catalog import Filters, TeamEntry


log = logging.getLogger("lol_draft.export")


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
    return shared(no_single_games(model.model_dump(mode="json", context={"samples": True})))


# Builder axes are team, window, opponent and part; absent string axes use "".
type Builder = Callable[[str, str, str, Part], object]
type TeamService = Callable[[Connection, str, str], BaseModel | None]


@dataclass(frozen=True, slots=True)
class FeatureBuild:
    build: Builder
    shape: Shape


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
        # without an evaluation (tests only) each served test says what the answers state
        self.evaluation = evaluation or Evaluation(
            rows=[],
            by_step=[],
            tests=[TestNote(key=k, evidence=e) for k, e in SERVED.items()],
        )
        self.rows: dict[str, list[dict[str, Any]]] = {t: [] for t in app_schema.metadata.tables}
        self.ids: dict[str, str] = {}
        self.windows: dict[str, list[str]] = {}
        self.filters: dict[str, Filters] = {}
        self.nesting: dict[str, set[tuple[str, str]]] = {}
        # (team, window, part, macro) -> games: every feature with parts asks the same counts
        self.part_games: dict[tuple[str, str, Part, bool], int] = {}
        self.team_window_rows: dict[tuple[str, str, bool], list[Any]] = {}
        builders: dict[Feature, Builder] = {
            Feature.filters: self._filters,
            Feature.players: self._players,
            Feature.habits: self._draft_habits,
            Feature.objectives: self._macro(objectives.build),
            Feature.economy: self._macro(economy.build),
            **{Feature(f"maps_{kind}"): self._map(kind) for kind in MapKind},
            Feature.matchup: self._matchup,
        }
        self.features: dict[Feature, FeatureBuild] = {
            f: FeatureBuild(builders[f], s) for f, s in SHAPES.items()
        }

    # a worker's exporter: the catalog rows of the parent, its own connection
    @classmethod
    def with_plan(cls, conn: Connection, plan: Plan) -> Exporter:
        found = cls(conn)
        found.ids, found.windows, found.filters = plan.ids, plan.windows, plan.filters
        found.rows["lineups"], found.rows["team_champions"] = plan.lineups, plan.champions
        return found

    def rows_of(self, workers: int = 1) -> dict[str, list[dict[str, Any]]]:
        with phase("catalog"):
            ids = counters.team_ids(self.conn)
            entries = [e for e in counters.team_entries(self.conn, ids) if keep_group(e.played)]
            self.ids = {e.slug: ids[e.slug] for e in entries}
            teams = [e.slug for e in entries]
            self.windows = windows = {team: self._windows(team) for team in teams}
            self._league(entries)
        with phase("draft counters"):
            self._draft(self.ids)
        with phase("teams"):
            by_team = self._by_team(teams, workers)
        for feature in self.features:  # feature by feature, as one process would write them
            for team in teams:
                answers, suppressed = by_team[team][feature]
                self.rows["answers"] += answers
                self.rows["suppressed"] += suppressed
        core = [f for f in CORE if f in self.features]
        with phase("settle"):
            self.windows = settle(self.rows, self.windows, self.nesting, core)
        self._manifest(windows)
        return self.rows

    # Each team's answers need only the catalog rows written before them, so teams run in worker
    # processes, each with its own build connection; one worker, or a database without a file,
    # runs here.
    def _by_team(self, teams: list[str], workers: int) -> dict[str, TeamRows]:
        path = self.conn.engine.url.database
        if workers < 2 or not path or len(teams) < 2:  # noqa: PLR2004
            return {team: self._timed(team) for team in teams}
        rows = self.rows
        plan = Plan(self.ids, self.windows, self.filters, rows["lineups"], rows["team_champions"])
        costliest = sorted(teams, key=lambda t: (-len(self.windows[t]), t))
        with ProcessPoolExecutor(
            min(workers, len(teams)), initializer=_open_worker, initargs=(path, plan)
        ) as pool:
            found = {}
            for team, (rows_, seconds) in zip(
                costliest, pool.map(_team_rows, costliest), strict=True
            ):
                self._log_job(team, seconds)
                found[team] = {f: (shared(a), m) for f, (a, m) in rows_.items()}
            return found

    def _log_job(self, team: str, seconds: float) -> None:
        log.info("job %s cost %d: %.1f s", team, len(self.windows[team]), seconds)

    def _timed(self, team: str) -> TeamRows:
        start = time.perf_counter()
        out = self.team_rows(team)
        self._log_job(team, time.perf_counter() - start)
        return out

    # every feature's answers and suppressed markers of one team
    def team_rows(self, team: str) -> TeamRows:
        written = self.rows["answers"], self.rows["suppressed"]
        out: TeamRows = {}
        try:
            for feature, f in self.features.items():
                self.rows["answers"], self.rows["suppressed"] = [], []
                for key, part in keys(f.shape, team, self.windows[team], list(self.windows)):
                    payload = f.build(team, key.window, key.opponent, part)
                    if payload is not None:
                        self._answer(feature, payload, key)
                    elif (
                        part != WHOLE
                        and self._part_games(team, key.window, part, macro=f.shape.macro) > 0
                    ):
                        # a one-game slice is kept out by the floor: a marker row tells the API
                        # "too few games" from "no games"
                        self.rows["suppressed"].append({"feature": feature, **key._asdict()})
                out[feature] = (self.rows["answers"], self.rows["suppressed"])
        finally:
            self.rows["answers"], self.rows["suppressed"] = written
        return out

    # key: team, window, opponent and slice, "" where the answer has none
    def _answer(self, feature: str, payload: object, key: AnswerKey = WHOLE_KEY) -> None:
        self.rows["answers"].append({"feature": feature, **key._asdict(), "payload": payload})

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

    def _filters(self, team: str, _window: str, _opponent: str, _part: Part) -> object:
        return _dump(self.filters[team])

    # the services read "last-10" with the team in it: "last-10@<team id>"
    def _w(self, team: str, window: str) -> str:
        return team_last_key(window, self.ids[team]) if is_last(window) else window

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
                    key = AnswerKey.of(team, window, phase=phase)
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

    def _dropped(self, team: str, window: str, part: Part, *, macro: bool = False) -> bool:
        return dropped(part, lambda p: self._part_games(team, window, p, macro=macro))

    def _players(self, team: str, window: str, _opponent: str, part: Part) -> object:
        if part != WHOLE and self._dropped(team, window, part):
            return None
        return _dump(players.build(self.conn, self.ids[team], self._w(team, window), part))

    def _draft_habits(self, team: str, window: str, _opponent: str, part: Part) -> object:
        if part != WHOLE and self._dropped(team, window, part):
            return None
        return _dump(draft_habits.build(self.conn, self.ids[team], self._w(team, window), part))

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
        self.rows |= counter_rows.draft_rows(self.conn, {team: key for key, team in teams.items()})

    def _manifest(self, windows: dict[str, list[str]]) -> None:
        reports = [a for a in self.rows["answers"] if a["feature"] == Feature.habits]
        stored = {(a["team"], a["window"]) for a in reports}
        values = {
            "version": EXPORT_VERSION,
            **catalog.health_facts(self.conn),
            "teams": len(self.rows["catalog_teams"]),
            "seasons": seasons(self.conn),
            "windows": {t: [w for w in ws if (t, w) in stored] for t, ws in windows.items()},
            "rules": {"min_games": MIN_GAMES, "grid": GRID, "min_cell": MIN_CELL},
            "rows": {t: len(table_rows) for t, table_rows in self.rows.items() if t != "manifest"},
            "answers": len(self.rows["answers"]),
        }
        self.rows["manifest"] = [{"key": k, "value": v} for k, v in values.items()]


# worker process state: an exporter over the worker's own read-only build connection
_WORKER: dict[str, Exporter] = {}


def _open_worker(path: str, plan: Plan) -> None:
    _WORKER["exporter"] = Exporter.with_plan(
        connect(Path(path), read_only=True, limit=BUILD_LIMIT).connect(), plan
    )


def _team_rows(team: str) -> tuple[TeamRows, float]:
    start = time.perf_counter()
    out = _WORKER["exporter"].team_rows(team)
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
