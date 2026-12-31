from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.windows import ALL
from lol_draft.evaluate.base.bootstrap import cluster_gain
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.services.champions.pools import BANNED, ban_states
from lol_draft.services.matches.rows import team_games

if TYPE_CHECKING:
    from lol_draft.dao.store import Store


class BanImpact(NoteStudy):
    name = "ban_impact"

    def note(self, store: Store) -> TestNote:
        rows, states = team_games(store, ALL), ban_states(store)
        cells: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
        games: dict[int, list[set[int]]] = defaultdict(lambda: [set(), set()])
        for r in rows:
            for state in states.get((r.game, r.team), {}).values():
                cell = cells[r.series]
                offset = 0 if state == BANNED else 2
                cell[offset] += r.won
                cell[offset + 1] += 1
                games[r.series][offset // 2].add(r.game)
        banned = Share(
            count=sum(c[0] for c in cells.values()), total=sum(c[1] for c in cells.values())
        )
        open_ = Share(
            count=sum(c[2] for c in cells.values()), total=sum(c[3] for c in cells.values())
        )
        span = cluster_gain([(c[0], c[1], c[2], c[3]) for c in cells.values()])
        gain = (
            round(banned.count / banned.total - open_.count / open_.total, 4)
            if banned.total and open_.total
            else None
        )
        evidence = Evidence.untested if span is None else Evidence.history
        if span is not None and span[1] < 0:
            evidence = Evidence.repeats
        return TestNote(
            key=CheckKey.ban_impact,
            evidence=evidence,
            statistic=TestStatistic.gain,
            value=gain,
            low=None if span is None else round(span[0], 4),
            high=None if span is None else round(span[1], 4),
            hit=banned,
            league=open_,
        )
