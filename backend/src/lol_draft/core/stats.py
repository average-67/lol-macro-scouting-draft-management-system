import random
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Sequence

    from lol_draft.core.evidence import Rate


def shrink_mean(mean: float, n: int, prior: float, k: float) -> float:
    return (mean * n + prior * k) / (n + k)


def x_of_n(rate: Rate) -> str:
    return f"{rate.x}/{rate.n} {rate.unit}"


def share_of(rate: Rate) -> float | None:
    return round(rate.x / rate.n, 3) if rate.n else None


MIN_CLUSTERS = 5  # fewer series cannot show how much a rate moves from one series to the next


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


MIN_MEAN = 2  # a mean or a median of one value is that value: a line needs two to be one
