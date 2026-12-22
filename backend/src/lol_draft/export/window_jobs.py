import logging
import math
import time
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING, Any

from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.engine import BUILD_LIMIT, connect
from lol_draft.export.layout import count

if TYPE_CHECKING:
    from collections.abc import Callable
    from datetime import date

    from sqlalchemy import Connection

    from lol_draft.export.exporter import Exporter
    from lol_draft.schemas.catalog import Filters


log = logging.getLogger("lol_draft.export")


# feature -> the answers of one team
type TeamRows = dict[str, list[dict[str, Any]]]


# what a worker needs of the catalog rows written before the teams (read-only, shared with the
# parent's exporter when it runs in one process)
@dataclass(frozen=True, slots=True)
class Plan:
    ids: dict[str, str]
    windows: dict[str, list[str]]
    filters: dict[str, Filters]
    lineups: list[dict[str, Any]]
    champions: list[dict[str, Any]]
    series: dict[str, str]
    replayed: frozenset[str]
    sources: tuple[str, ...]
    since: date | None


# Each answer needs only the catalog rows written before it, so the work runs in worker
# processes, each with its own build connection; one worker, or a database without a file,
# runs here. A task is one window for a group of teams: its reads are made once, kept for
# the group and dropped after it, so a worker holds one window at a time and the peak memory
# does not grow with the windows. Tasks start largest first; a big window is split by team.
def by_team(exporter: Exporter, teams: list[str], workers: int) -> dict[str, TeamRows]:
    path = exporter.conn.engine.url.database
    if workers < 2 or not path or len(teams) < 2:  # noqa: PLR2004
        return {team: exporter.timed(team) for team in teams}
    tables = exporter.rows
    plan = Plan(
        exporter.ids,
        exporter.windows,
        exporter.filters,
        tables["lineups"],
        tables["team_champions"],
        exporter.series,
        exporter.replayed,
        Sources.chosen,
        Sources.since,
    )
    found: dict[str, TeamRows] = {team: {f: [] for f in exporter.features} for team in teams}
    order: dict[tuple[str, str], list[tuple[int, dict[str, Any]]]] = {}
    tasks = _tasks(exporter, teams, workers)
    with ProcessPoolExecutor(
        workers, initializer=_open_worker, initargs=(path, exporter.with_plan, plan)
    ) as pool:
        for (window, _), (rows_, seconds) in zip(tasks, pool.map(_window_rows, tasks), strict=True):
            log.info("job window %s: %.1f s", window, seconds)
            for team, by_feature in rows_.items():
                for feature, tagged in by_feature.items():
                    order[team, feature] = [*order.get((team, feature), []), *tagged]
    for (team, feature), tagged in order.items():
        found[team][feature] = [row for _, row in sorted(tagged, key=lambda t: t[0])]
    return found


# (window, teams) tasks, heaviest first. A (team, window) weighs its answers times its games:
# the reads of a window grow with its games and every answer asks for them again.
def _tasks(exporter: Exporter, teams: list[str], workers: int) -> list[tuple[str, tuple[str, ...]]]:
    games = {(r["team"], r["window"]): r["games"] for r in exporter.rows["catalog_windows"]}
    everyone = list(exporter.windows)
    weight: dict[str, dict[str, int]] = {}
    answers = sum(
        count(f.shape, len(everyone)) for f in exporter.features.values() if f.shape.windows
    )
    for team in teams:
        for window in exporter.windows[team]:
            size = games.get((team, window), 0) + 1
            weight.setdefault(window, {})[team] = answers * size
    cap = sum(sum(w.values()) for w in weight.values()) / (4 * workers)
    tasks: list[tuple[int, str, tuple[str, ...]]] = []
    for window, by_weight in weight.items():
        chunks = max(1, math.ceil(sum(by_weight.values()) / cap))
        groups: list[list[str]] = [[] for _ in range(chunks)]
        load = [0] * chunks
        for team in sorted(by_weight, key=lambda t: (-by_weight[t], t)):
            k = load.index(min(load))
            groups[k].append(team)
            load[k] += by_weight[team]
        tasks += [(w, window, tuple(sorted(g))) for w, g in zip(load, groups, strict=True) if g]
    tasks.sort(key=lambda t: (-t[0], t[1], t[2]))
    return [("", tuple(teams)), *((window, group) for _, window, group in tasks)]


# worker process state: an exporter over the worker's own read-only build connection
_WORKER: dict[str, Exporter] = {}


def _open_worker(path: str, with_plan: Callable[[Connection, Plan], Exporter], plan: Plan) -> None:
    Sources.use(plan.sources, plan.since)
    _WORKER["exporter"] = with_plan(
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
