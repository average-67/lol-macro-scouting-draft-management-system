import logging
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from lol_draft.dao.store import Store, connect
from lol_draft.evaluate.draft.ban_impact import BanImpact
from lol_draft.evaluate.draft.first_bans import FirstBans
from lol_draft.evaluate.draft.protect import Protect
from lol_draft.evaluate.draft.steps import DraftLists
from lol_draft.evaluate.forecast.meetings import LastGames, Meetings
from lol_draft.evaluate.forecast.strength import Strength
from lol_draft.evaluate.forecast.win_draft import WinDraft
from lol_draft.evaluate.forecast.win_estimate import WinEstimate
from lol_draft.evaluate.habits.flags import Flags
from lol_draft.evaluate.habits.fresh import Fresh
from lol_draft.evaluate.habits.records import Records
from lol_draft.evaluate.habits.repeat import RepeatRow, Repeats, served_tests
from lol_draft.evaluate.habits.shrink import Shrink
from lol_draft.evaluate.habits.walk import TeamNumbers
from lol_draft.evaluate.map.lanes import Lanes
from lol_draft.evaluate.map.maps import Maps
from lol_draft.evaluate.map.sides import AfterLossFirstPick, SideByGame
from lol_draft.evaluate.players.pools import PlayerPools
from lol_draft.evaluate.players.traits import Players
from lol_draft.schemas.enums import CheckKey

if TYPE_CHECKING:
    from lol_draft.evaluate.base.study import Study
    from lol_draft.evaluate.draft.score import Report
    from lol_draft.schemas.checks.evaluation import Evaluation, TestNote

DRAFT, REPEATS = DraftLists(), Repeats()
TESTS: tuple[Study[list[TestNote]], ...] = (
    WinEstimate(),
    WinDraft(),
    BanImpact(),
    Shrink(),
    Strength(),
    AfterLossFirstPick(),
    SideByGame(),
    Maps(),
    Lanes(),
    TeamNumbers(),
    Fresh(),
    Protect(),
    Flags(),
    Players(),
    FirstBans(),
    PlayerPools(),
    Meetings(),
    LastGames(),
    Records(),
)
STUDIES: dict[str, Study[Any]] = {s.name: s for s in (DRAFT, REPEATS, *TESTS)}
log = logging.getLogger("lol_draft")


@dataclass(frozen=True, slots=True)
class Suite:
    evaluation: Evaluation
    report: Report
    repeats: list[RepeatRow]


def _one(url: str, name: str) -> object:
    engine = connect(url)
    try:
        study = STUDIES[name]
        return study.run(Store(engine, detail_only=study.hackathon_only))
    finally:
        engine.dispose()


def run(url: str, workers: int = 1) -> Suite:
    found: dict[str, Any] = {}
    started = time.monotonic()
    with ProcessPoolExecutor(min(workers, len(STUDIES))) as pool:
        running = {pool.submit(_one, url, name): name for name in STUDIES}
        for done in as_completed(running):
            found[running[done]] = done.result()
            log.info("evaluate %s done after %.0f s", running[done], time.monotonic() - started)
    evaluation, report = found[DRAFT.name]
    repeats = found[REPEATS.name]
    tests = [
        *(t for t in evaluation.tests if t.key != CheckKey.lane_flag),
        *served_tests(repeats),
        *(note for study in TESTS for note in found[study.name]),
    ]
    return Suite(evaluation.model_copy(update={"tests": tests}), report, repeats)
