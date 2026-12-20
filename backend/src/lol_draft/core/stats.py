import random
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Callable, Sequence

    from lol_draft.core.evidence import Share


def shrink_mean(mean: float, n: int, prior: float, k: float) -> float:
    return (mean * n + prior * k) / (n + k)


def x_of_n(rate: Share) -> str:
    return f"{rate.count}/{rate.total}"


def share_of(rate: Share) -> float | None:
    return round(rate.count / rate.total, 3) if rate.total else None


# how much more often the rate happens than its baseline, 4 decimals
def lift(rate: Share, league: Share) -> float:
    return round((share_of(rate) or 0.0) - (share_of(league) or 0.0), 4)


MIN_CLUSTERS = 5  # fewer series cannot show how much a rate moves from one series to the next
MIN_MEAN = 2  # a mean or a median of one value is that value: a line needs two to be one


# 95% span of a pooled rate, resampling whole series (games of one series are not independent)
def cluster_bootstrap(
    clusters: Sequence[tuple[float, int]], draws: int = 2000, seed: int = 0
) -> tuple[float, float] | None:
    if len(clusters) < MIN_CLUSTERS:
        return None
    rng = random.Random(seed)
    rates = []
    for _ in range(draws):
        picked = rng.choices(clusters, k=len(clusters))
        rates.append(sum(x for x, _ in picked) / sum(n for _, n in picked))
    rates.sort()
    return rates[round(0.025 * (draws - 1))], rates[round(0.975 * (draws - 1))]


# 95% span of the difference of two pooled rates over the same series, resampling whole series
def cluster_gain(
    clusters: Sequence[tuple[float, int, float, int]], draws: int = 1000, seed: int = 0
) -> tuple[float, float] | None:
    if len(clusters) < MIN_CLUSTERS:
        return None
    rng = random.Random(seed)
    gains = []
    for _ in range(draws):
        picked = rng.choices(clusters, k=len(clusters))
        n, base_n = sum(c[1] for c in picked), sum(c[3] for c in picked)
        if not n or not base_n:
            continue
        gains.append(sum(c[0] for c in picked) / n - sum(c[2] for c in picked) / base_n)
    if len(gains) < draws // 2:
        return None
    gains.sort()
    return gains[round(0.025 * (len(gains) - 1))], gains[round(0.975 * (len(gains) - 1))]


# 95% span of a statistic over items in clusters, resampling whole clusters, with the one-sided
# share of draws at or below 0 (add-one) for a Benjamini-Hochberg pass
def cluster_statistic[T](
    clusters: Sequence[Sequence[T]],
    statistic: Callable[[list[T]], float | None],
    draws: int = 500,
    seed: int = 0,
) -> tuple[float, float, float] | None:
    rng = random.Random(seed)
    found = []
    for _ in range(draws):
        picked = [item for c in rng.choices(clusters, k=len(clusters)) for item in c]
        if (value := statistic(picked)) is not None:
            found.append(value)
    if not found:
        return None
    found.sort()
    below = sum(v <= 0 for v in found)
    last = len(found) - 1
    return found[round(0.025 * last)], found[round(0.975 * last)], (below + 1) / (len(found) + 1)
