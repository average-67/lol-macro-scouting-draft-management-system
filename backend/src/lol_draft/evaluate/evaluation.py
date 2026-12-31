import logging
import time
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor, as_completed
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from lol_draft.dao.store import Store, connect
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
from lol_draft.evaluate.shrink import shrink_test
from lol_draft.evaluate.side_after_win import after_win_red_test
from lol_draft.evaluate.strength import strength_test
from lol_draft.evaluate.traits import traits_tests
from lol_draft.evaluate.win_draft import win_draft_test
from lol_draft.evaluate.win_estimate import win_estimate_test

if TYPE_CHECKING:
    from lol_draft.schemas.evaluation import Evaluation, TestNote


type Stage = Callable[[Store], Any]


def _draft(store: Store) -> tuple[Evaluation, Report]:
    report = Report()
    return evaluate(store, report=report), report


def _one(test: Callable[[Store], TestNote]) -> Stage:
    return lambda store: [test(store)]


STAGES: dict[str, Stage] = {
    "draft": _draft,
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


@dataclass(frozen=True, slots=True)
class Suite:
    evaluation: Evaluation
    report: Report
    repeats: list[RepeatRow]


def _stage(url: str, name: str) -> object:
    engine = connect(url)
    try:
        return STAGES[name](Store(engine, detail_only=True))
    finally:
        engine.dispose()


def run(url: str, workers: int = 1) -> Suite:
    found: dict[str, Any] = {}
    started = time.monotonic()
    with ProcessPoolExecutor(min(workers, len(STAGES))) as pool:
        stages = {pool.submit(_stage, url, name): name for name in STAGES}
        for done in as_completed(stages):
            found[stages[done]] = done.result()
            log.info("evaluate %s done after %.0f s", stages[done], time.monotonic() - started)
    evaluation, report = found["draft"]
    repeats = found["repeat"]
    tests = [
        *evaluation.tests,
        *served_tests(repeats),
        *(t for n in STAGES if n not in {"draft", "repeat"} for t in found[n]),
    ]
    return Suite(evaluation.model_copy(update={"tests": tests}), report, repeats)
