# The test of the pre-game win chance: each game of the latest season is called from the ratings
# and the side before it (services/rating.py), the same code the matchup answer serves.

from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence, Share
from lol_draft.core.rating import BAND_KEYS, band_of, walk
from lol_draft.dao.build_reads.results import results
from lol_draft.evaluate.bootstrap import cluster_bootstrap
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.schemas.evaluation import TestBand, TestNote

if TYPE_CHECKING:
    from sqlalchemy import Engine

EVEN = 0.5


def win_estimate_test(build: Engine) -> TestNote:
    with build.connect() as conn:
        rows = results(conn)
    called = [c for c in walk(rows) if c.ready]
    latest = max((c.season for c in called if c.season), default=None)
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
    # the plain guess: the side that had won more games before
    plain = Share(count=sum((c.side_only > EVEN) == c.blue_won for c in scored), total=n)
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
        league=plain,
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
