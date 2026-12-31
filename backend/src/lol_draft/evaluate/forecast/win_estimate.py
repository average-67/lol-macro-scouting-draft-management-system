from collections import defaultdict
from itertools import groupby
from operator import itemgetter
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.numbers.rating import BAND_KEYS, band_of, walk
from lol_draft.dao.reads.results import results
from lol_draft.evaluate.base.bootstrap import cluster_gain
from lol_draft.evaluate.base.notes import evidence_of
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.evaluate.forecast.meetings import better_record
from lol_draft.schemas.checks.evaluation import TestBand, TestNote
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.services.matchup.matchup import SeasonRecords

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

EVEN = 0.5


class WinEstimate(NoteStudy):
    name = "win_estimate"
    hackathon_only = True

    def note(self, store: Store) -> TestNote:
        rows = results(store)
        called = walk(rows)
        records = SeasonRecords()
        cells: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
        bands: dict[str, list[int]] = {key: [0, 0] for key in BAND_KEYS}
        for _, group in groupby(rows, key=itemgetter("started_at")):
            together = list(group)
            for g in together:
                c = next(called)
                best = better_record(records, g["season"], g["blue"], g["red"])
                if not c.ready or not g["season"] or best is None:
                    continue
                cell = cells[c.series]
                cell[0] += (c.p_blue > EVEN) == c.blue_won
                cell[1] += 1
                cell[2] += (best == g["blue"]) == c.blue_won
                cell[3] += 1
                for p, won in ((c.p_blue, c.blue_won), (1 - c.p_blue, not c.blue_won)):
                    held = bands[band_of(p)]
                    held[0] += won
                    held[1] += 1
            for g in together:
                records.add(g["season"], g["league"], g["blue"], g["red"], g["winner"])
        clusters = [(a, b, c, d) for a, b, c, d in cells.values()]
        span = cluster_gain(clusters)
        if span is None:
            return TestNote(key=CheckKey.win_estimate, evidence=Evidence.untested)
        won, n, guess = (sum(c[i] for c in clusters) for i in range(3))
        return TestNote(
            key=CheckKey.win_estimate,
            evidence=evidence_of(span),
            statistic=TestStatistic.share_gain,
            value=round((won - guess) / n, 4),
            low=round(span[0], 4),
            high=round(span[1], 4),
            hit=Share(count=won, total=n),
            league=Share(count=guess, total=n),
            games=n,
            clusters=len(clusters),
            bands=[
                TestBand(band=key, rate=Share(count=x, total=k))
                for key, (x, k) in bands.items()
                if k
            ],
        )
