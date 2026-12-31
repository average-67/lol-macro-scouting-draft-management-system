from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.evaluate.base.bootstrap import cluster_gain
from lol_draft.evaluate.base.notes import evidence_of
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import TestStatistic

if TYPE_CHECKING:
    from lol_draft.schemas.enums import CheckKey


class Tries:
    def __init__(self) -> None:
        self.cells: dict[int, dict[int, list[int]]] = defaultdict(dict)

    def add(self, season: int | None, series: int, *, ours: bool, guess: bool) -> None:
        if season is not None:
            cell = self.cells[season].setdefault(series, [0, 0, 0])
            cell[0] += ours
            cell[1] += guess
            cell[2] += 1

    def note(self, key: CheckKey) -> TestNote:
        if not self.cells:
            return TestNote(key=key, evidence=Evidence.untested)
        season = max(self.cells)
        cells = list(self.cells[season].values())
        ours, guess, total = (sum(c[i] for c in cells) for i in range(3))
        span = cluster_gain([(x, n, y, n) for x, y, n in cells])
        return TestNote(
            key=key,
            evidence=evidence_of(span),
            statistic=TestStatistic.share_gain,
            value=round((ours - guess) / total, 4),
            low=None if span is None else round(span[0], 4),
            high=None if span is None else round(span[1], 4),
            hit=Share(count=ours, total=total),
            league=Share(count=guess, total=total),
            clusters=len(cells),
            season=season,
        )
