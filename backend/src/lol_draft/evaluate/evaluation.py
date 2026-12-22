# The draft-list walk and every macro test over the build database, each one stage. Stages read
# only the build database, so with workers they run in separate processes, each on its own
# read-only connection; the results are joined in the one fixed order below.

import logging
import time
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor, as_completed
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING, Any

from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.engine import BUILD_LIMIT, connect
from lol_draft.evaluate.ban_impact import ban_impact_test
from lol_draft.evaluate.builds import builds_tests
from lol_draft.evaluate.draft_score import Report
from lol_draft.evaluate.draft_walk import evaluate
from lol_draft.evaluate.events import dragon_events_test
from lol_draft.evaluate.flags import flags_test
from lol_draft.evaluate.fresh import fresh_test
from lol_draft.evaluate.maps_wards import maps_wards_test
from lol_draft.evaluate.protect import protect_test
from lol_draft.evaluate.repeat import RepeatRow, served_tests
from lol_draft.evaluate.repeat import from_build as repeat_from_build
from lol_draft.evaluate.role_accuracy import RoleAccuracy
from lol_draft.evaluate.role_accuracy import from_build as roles_from_build
from lol_draft.evaluate.shrink import shrink_test
from lol_draft.evaluate.side_after_win import after_win_red_test
from lol_draft.evaluate.strength import strength_test
from lol_draft.evaluate.traits import traits_tests
from lol_draft.evaluate.win_draft import win_draft_test
from lol_draft.evaluate.win_estimate import win_estimate_test

if TYPE_CHECKING:
    from datetime import date

    from sqlalchemy import Engine

    from lol_draft.schemas.evaluation import Evaluation, TestNote

# in the cache file's name: bump it when the tests change but the rows keep their shape
EVALUATION_VERSION = 27

type Stage = Callable[[Engine], Any]


def _draft(build: Engine) -> tuple[Evaluation, Report]:
    report = Report()
    return evaluate(build, report=report), report


def _one(test: Callable[[Engine], TestNote]) -> Stage:
    return lambda build: [test(build)]


# the walk first: it is the longest, so it starts at once; the order of the tests after it is the
# order of `Evaluation.tests`
STAGES: dict[str, Stage] = {
    "draft": _draft,
    "roles": roles_from_build,
    "repeat": repeat_from_build,
    "win_estimate": _one(win_estimate_test),
    "win_draft": _one(win_draft_test),
    "ban_impact": _one(ban_impact_test),
    "shrink": _one(shrink_test),
    "strength": _one(strength_test),
    "after_win_red": _one(after_win_red_test),
    "maps_wards": _one(maps_wards_test),
    "dragon_events": _one(dragon_events_test),
    "fresh": _one(fresh_test),
    "protect": _one(protect_test),
    "flags": _one(flags_test),
    "traits": traits_tests,
    "builds": builds_tests,
}
log = logging.getLogger("lol_draft")
EXTRA = frozenset({"roles"})  # what only `lol-draft evaluate` writes


@dataclass(frozen=True, slots=True)
class Suite:
    evaluation: Evaluation
    report: Report
    repeats: list[RepeatRow]
    roles: RoleAccuracy | None


def _stage(path: str, name: str, sources: tuple[str, ...], since: date | None) -> object:
    Sources.use(sources, since)
    build = connect(Path(path), read_only=True, limit=BUILD_LIMIT)
    try:
        return STAGES[name](build)
    finally:
        build.dispose()


def run(build: Engine, workers: int = 1, *, roles: bool = False) -> Suite:
    names = [n for n in STAGES if roles or n not in EXTRA]
    found: dict[str, Any]
    path = build.url.database
    if workers < 2 or not path:  # noqa: PLR2004
        found = {n: STAGES[n](build) for n in names}
    else:
        with ProcessPoolExecutor(min(workers, len(names))) as pool:
            started = time.monotonic()
            futures = {
                pool.submit(_stage, path, n, Sources.chosen, Sources.since): n for n in names
            }
            found = {}
            for done in as_completed(futures):
                found[futures[done]] = done.result()
                log.info("evaluate %s done after %.0f s", futures[done], time.monotonic() - started)
    evaluation, report = found["draft"]
    repeats = found["repeat"]
    tests = [
        *evaluation.tests,
        *served_tests(repeats),
        *(t for n in names if n not in {"draft", "repeat"} | EXTRA for t in found[n]),
    ]
    return Suite(
        evaluation.model_copy(update={"tests": tests}), report, repeats, found.get("roles")
    )
