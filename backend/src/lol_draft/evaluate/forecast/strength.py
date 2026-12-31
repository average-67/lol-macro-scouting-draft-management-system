from collections import defaultdict
from itertools import groupby
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.dao.reads.results import results
from lol_draft.evaluate.base.bootstrap import cluster_gain
from lol_draft.evaluate.base.notes import evidence_of
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import CheckKey, StrengthWord, TestStatistic
from lol_draft.services.matchup.matchup import SeasonRecords

if TYPE_CHECKING:
    from lol_draft.dao.store import Store


class Strength(NoteStudy):
    name = "strength"

    def note(self, store: Store) -> TestNote:
        rows = results(store)
        records = SeasonRecords()
        called: list[tuple[int, str, bool, bool]] = []
        for _, batch in groupby(rows, key=lambda row: row["started_at"]):
            together = list(batch)
            for g in together:
                word, favourite, _ = records.call(g["season"], g["blue"], g["red"])
                if word == StrengthWord.edge and favourite is not None:
                    called.append(
                        (
                            g["season"],
                            g["series"],
                            favourite == g["winner"],
                            g["blue"] == g["winner"],
                        )
                    )
            for g in together:
                records.add(g["season"], g["league"], g["blue"], g["red"], g["winner"])
        latest = max((c[0] for c in called if c[0]), default=None)
        clusters: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
        for season, series, favourite_won, blue_won in called:
            if season == latest:
                cell = clusters[series]
                cell[0] += favourite_won
                cell[1] += 1
                cell[2] += blue_won
                cell[3] += 1
        span = cluster_gain([(a, n, b, m) for a, n, b, m in clusters.values()])
        if span is None:
            return TestNote(key=CheckKey.win_gate, evidence=Evidence.untested)
        n = sum(c[1] for c in clusters.values())
        won, blue = (sum(c[i] for c in clusters.values()) for i in (0, 2))
        return TestNote(
            key=CheckKey.win_gate,
            evidence=evidence_of(span),
            statistic=TestStatistic.gain,
            value=round(won / n - blue / n, 4),
            low=round(span[0], 4),
            high=round(span[1], 4),
            hit=Share(count=won, total=n),
            league=Share(count=blue, total=n),
            games=n,
            clusters=len(clusters),
            season=latest,
        )
