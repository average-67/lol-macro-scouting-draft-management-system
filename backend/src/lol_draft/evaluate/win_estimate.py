# The test of the pre-game win chance: each game of the latest season is called from the ratings
# and the side before it (services/rating.py), the same code the matchup answer serves.

from collections import defaultdict
from itertools import groupby
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence, Share
from lol_draft.core.rating import BAND_KEYS, Called, band_of, draft_chance, draft_strength, walk
from lol_draft.core.stats import cluster_bootstrap
from lol_draft.dao.build_reads import picks, results
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.schemas.evaluation import TestBand, TestNote

if TYPE_CHECKING:
    from sqlalchemy import Engine

EVEN = 0.5


def win_tests(build: Engine) -> list[TestNote]:
    return [win_estimate_test(build), win_draft_test(build)]


def win_estimate_test(build: Engine) -> TestNote:
    with build.connect() as conn:
        rows = results(conn)
    called = [c for c in walk(rows) if c.ready]
    latest = max((c.season for c in called if c.season is not None), default=None)
    if latest is None:
        return TestNote(key=CheckKey.win_estimate, evidence=Evidence.untested)
    scored = [c for c in called if c.season == latest]
    if not scored:
        return TestNote(key=CheckKey.win_estimate, evidence=Evidence.untested)
    n = len(scored)
    miss = [(c.p_blue - c.blue_won) ** 2 for c in scored]
    side = [(c.side_only - c.blue_won) ** 2 for c in scored]
    # the gain over the side-only chance, resampling whole series
    by_series: dict[str, list[float]] = defaultdict(lambda: [0.0, 0])
    for c, a, b in zip(scored, miss, side, strict=True):
        cell = by_series[c.series]
        cell[0] += b - a
        cell[1] += 1
    span = cluster_bootstrap([(x, int(k)) for x, k in by_series.values()])
    # both teams of a game are read: the chance of the named team, won or lost
    bands: dict[str, list[int]] = {key: [0, 0] for key in BAND_KEYS}
    band_games: dict[str, set[str]] = {key: set() for key in BAND_KEYS}
    for c in scored:
        for p, won in ((c.p_blue, c.blue_won), (1 - c.p_blue, not c.blue_won)):
            key = band_of(p)
            cell = bands[key]
            cell[0] += won
            cell[1] += 1
            band_games[key].add(c.game)
    favourite = Share(count=sum((c.p_blue > EVEN) == c.blue_won for c in scored), total=n)
    score, baseline = round(sum(miss) / n, 4), round(sum(side) / n, 4)
    calibrated = span is not None and span[0] > 0
    return TestNote(
        key=CheckKey.win_estimate,
        evidence=Evidence.estimated if calibrated else Evidence.history,
        statistic=TestStatistic.brier_gain,
        value=round(baseline - score, 4),
        low=None if span is None else round(span[0], 4),
        high=None if span is None else round(span[1], 4),
        baseline=baseline,
        score=score,
        hit=favourite,
        season=latest,
        bands=[
            TestBand(
                band=key,
                rate=Share(count=x, total=k),
            )
            for key, (x, k) in bands.items()
            if k
        ],
    )


NEWTON = 8


# One term is added to the rating's chance: the gap of the two drafts' champions, each a shrunk
# win rate from the games before (services/reference.py). Its weight is fitted on the seasons
# before the latest and scored on the latest, so the window is held out.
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
    latest = max((c.season for c, _ in seen if c.season is not None), default=None)
    fitted = [(c, d) for c, d in seen if c.season != latest]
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
    evidence = Evidence.untested if span is None else Evidence.history
    if span is not None and span[0] > 0:
        evidence = Evidence.repeats
    return TestNote(
        key=CheckKey.win_draft,
        evidence=evidence,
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
