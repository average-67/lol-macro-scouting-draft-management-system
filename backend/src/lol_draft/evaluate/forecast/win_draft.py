from collections import defaultdict
from itertools import groupby
from typing import TYPE_CHECKING

from lol_draft.core.draft.strength import draft_chance, draft_strength
from lol_draft.core.numbers.evidence import Evidence
from lol_draft.core.numbers.rating import Called, walk
from lol_draft.dao.reads.drafts import picks
from lol_draft.dao.reads.results import results
from lol_draft.evaluate.base.bootstrap import cluster_bootstrap
from lol_draft.evaluate.base.notes import evidence_of
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import CheckKey, TestStatistic

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

NEWTON = 8


def _draft_gaps(rows: list[dict], drafts: dict) -> list[tuple[Called, float]]:
    champ: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    seen: list[tuple[Called, float]] = []
    batches = zip(rows, walk(rows), strict=True)
    for _, batch in groupby(batches, key=lambda pair: pair[0]["started_at"]):
        games = list(batch)
        for g, c in games:
            shown = drafts.get(g["game"], {})
            blue, red = (draft_strength(champ, shown.get(g[side], [])) for side in ("blue", "red"))
            if c.ready:
                seen.append((c, blue - red))
        for g, _ in games:
            shown = drafts.get(g["game"], {})
            for team in (g["blue"], g["red"]):
                for champion in shown.get(team, []):
                    champ[champion][0] += team == g["winner"]
                    champ[champion][1] += 1
    return seen


def _weight(fitted: list[tuple[Called, float]]) -> float:
    weight = 0.0
    for _ in range(NEWTON):
        step = hess = 0.0
        for c, d in fitted:
            p = draft_chance(c.p_blue, weight, d)
            step += (c.blue_won - p) * d
            hess += p * (1 - p) * d * d
        weight += step / hess if hess else 0.0
    return weight


class WinDraft(NoteStudy):
    name = "win_draft"
    hackathon_only = True

    def note(self, store: Store) -> TestNote:
        seen = _draft_gaps(results(store), picks(store))
        latest = max((c.season for c, _ in seen if c.season), default=None)
        fitted = [(c, d) for c, d in seen if c.season != latest and c.detail]
        scored = [(c, d) for c, d in seen if c.season == latest]
        if not fitted or not scored:
            return TestNote(key=CheckKey.win_draft, evidence=Evidence.untested)
        weight = _weight(fitted)
        by_series: dict[int, list[float]] = defaultdict(lambda: [0.0, 0])
        before = after = 0.0
        for c, d in scored:
            p = draft_chance(c.p_blue, weight, d)
            before += (c.p_blue - c.blue_won) ** 2
            after += (p - c.blue_won) ** 2
            cell = by_series[c.series]
            cell[0] += (c.p_blue - c.blue_won) ** 2 - (p - c.blue_won) ** 2
            cell[1] += 1
        span = cluster_bootstrap([(x, int(k)) for x, k in by_series.values()])
        baseline, score = round(before / len(scored), 4), round(after / len(scored), 4)
        return TestNote(
            key=CheckKey.win_draft,
            evidence=evidence_of(span),
            statistic=TestStatistic.brier_gain,
            value=round(baseline - score, 4),
            low=None if span is None else round(span[0], 4),
            high=None if span is None else round(span[1], 4),
            baseline=baseline,
            score=score,
            games=len(scored),
            clusters=len(by_series),
            season=latest,
            weight=round(weight, 6),
        )
