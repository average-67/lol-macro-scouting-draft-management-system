import gc
import logging
import time
from dataclasses import dataclass, field
from threading import Thread
from typing import TYPE_CHECKING, Self

from lol_draft.dao.loads import latest_version, read_evaluation
from lol_draft.dao.reads.games import seasons, tracked_teams
from lol_draft.dao.store import Store
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.draft.lists.counter_rows import draft_rows
from lol_draft.services.draft.lists.counters import Counters
from lol_draft.services.live import accuracy
from lol_draft.services.live.answers import Answers
from lol_draft.services.live.catalog import Catalog
from lol_draft.services.live.teams import goal_rows
from lol_draft.services.matches.history import series_keys
from lol_draft.services.matches.replay import Replays
from lol_draft.services.matchup.matchup import ratings
from lol_draft.services.windows import team_windows

if TYPE_CHECKING:
    from lol_draft.dao.loads import Version
    from lol_draft.dao.store import Engine
    from lol_draft.schemas.checks.accuracy import AccuracyOut
    from lol_draft.services.live.logos import Logos

log = logging.getLogger("lol_draft")

CHECK_EVERY_S = 300


@dataclass(frozen=True, slots=True)
class Dataset:
    version: Version
    catalog: Catalog
    answers: Answers
    counters: Counters
    replays: Replays
    accuracy: AccuracyOut | None
    bodies: dict[str, tuple[bytes, str]] = field(default_factory=dict)

    @classmethod
    def load(cls, engine: Engine, logos: Logos) -> Self:
        version = latest_version(engine)
        store = Store(engine)
        evaluation = read_evaluation(engine)
        tests = evaluation.tests if evaluation else []
        win_draft = next((t for t in tests if t.key == CheckKey.win_draft), None)
        rows = draft_rows(store, tracked_teams(store), win_draft=win_draft)
        counters = Counters.from_rows(rows | {"team_goals": goal_rows(store)})
        replays = Replays(evaluation.replay if evaluation else [], series_keys(store))
        return cls(
            version=version,
            catalog=Catalog(store, counters, logos),
            answers=Answers(store, counters, replays.keys),
            counters=counters,
            replays=replays,
            accuracy=accuracy.build(evaluation) if evaluation else None,
        ).warmed(store)

    def warmed(self, store: Store) -> Self:
        self.counters.warm()
        _ = self.catalog.teams, self.catalog.champions
        teams = list(tracked_teams(store))
        for team in teams:
            team_windows(store, team)
        for team in teams[:1]:
            self.answers.warm(team)
        for season in seasons(store)[-1:]:
            ratings(store, season)
        return self


class LiveData:
    def __init__(self, engine: Engine, logos: Logos) -> None:
        self._engine, self._logos = engine, logos
        self.current = self._load()

    def _load(self) -> Dataset:
        started = time.perf_counter()
        found = Dataset.load(self._engine, self._logos)
        log.info("data of load %s ready in %.1f s", found.version, time.perf_counter() - started)
        return found

    def refresh(self) -> bool:
        if latest_version(self._engine) == self.current.version:
            return False
        gc.unfreeze()
        self.current = self._load()
        gc.collect()
        gc.freeze()
        return True

    def watch(self) -> None:
        gc.freeze()
        Thread(target=self._watch, name="new-data", daemon=True).start()

    def _watch(self) -> None:
        while True:
            time.sleep(CHECK_EVERY_S)
            try:
                self.refresh()
            except Exception:
                log.exception("new data could not be read: the last data stays")
