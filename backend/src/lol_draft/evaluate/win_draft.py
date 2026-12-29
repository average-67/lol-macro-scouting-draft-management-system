# The test of the draft's part in the win chance: one term is added to the rating's chance, the gap
# of the two drafts' champions, each a shrunk win rate from the games before. Its weight is fitted
# on the starter games of the seasons before the latest and scored on the latest, so the window is
# held out.

from collections import defaultdict
from itertools import groupby
from typing import TYPE_CHECKING

from lol_draft.core.draft_strength import draft_chance, draft_strength
from lol_draft.core.evidence import Evidence
from lol_draft.core.rating import FIT_SOURCE, Called, walk
from lol_draft.dao.build_reads.drafts import picks
from lol_draft.dao.build_reads.results import results
from lol_draft.evaluate.bootstrap import cluster_bootstrap
from lol_draft.evaluate.notes import evidence_of
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.schemas.evaluation import TestNote

if TYPE_CHECKING:
    from sqlalchemy import Engine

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


def win_draft_test(build: Engine) -> TestNote:
    with build.connect() as conn:
        seen = _draft_gaps(results(conn), picks(conn))
    latest = max((c.season for c, _ in seen if c.season), default=None)
    fitted = [(c, d) for c, d in seen if c.season != latest and c.source == FIT_SOURCE]
    scored = [(c, d) for c, d in seen if c.season == latest]
    if not fitted or not scored:
        return TestNote(key=CheckKey.win_draft, evidence=Evidence.untested)
    weight = _weight(fitted)
    by_series: dict[str, list[float]] = defaultdict(lambda: [0.0, 0])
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
