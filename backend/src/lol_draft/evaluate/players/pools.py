from collections import Counter, defaultdict, deque
from itertools import groupby
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft.pools import Pool
from lol_draft.core.numbers.evidence import THIN
from lol_draft.core.numbers.order import ranked
from lol_draft.core.windows import ALL
from lol_draft.dao.reads.seats import player_rows
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.evaluate.base.tries import Tries
from lol_draft.schemas.enums import CheckKey

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.dao.store import Store
    from lol_draft.schemas.checks.evaluation import TestNote


GUESS_LAST = 40


def score_pools(rows: Iterable[dict[str, Any]]) -> Tries:
    pools: dict[str, Pool] = defaultdict(Pool)
    recent: dict[str, deque[str]] = defaultdict(lambda: deque(maxlen=GUESS_LAST))
    tries = Tries()
    for _, together in groupby(rows, key=lambda r: r["started_at"]):
        picks = [r for r in together if r["champion"] is not None]
        for r in picks:
            pool = pools[r["player"]].comfort()
            if len(recent[r["player"]]) >= THIN and pool:
                usual = {c for c, _ in ranked(Counter(recent[r["player"]]), len(pool))}
                tries.add(
                    r["season"],
                    r["series"],
                    ours=r["champion"] in pool,
                    guess=r["champion"] in usual,
                )
        for r in picks:
            pools[r["player"]].add(r["champion"])
            recent[r["player"]].append(r["champion"])
    return tries


class PlayerPools(NoteStudy):
    name = "player_pools"

    def note(self, store: Store) -> TestNote:
        return score_pools(player_rows(store, ALL)).note(CheckKey.player_pools)
