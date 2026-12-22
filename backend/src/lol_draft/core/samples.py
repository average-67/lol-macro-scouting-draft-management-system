from statistics import fmean, median
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Sequence

    from lol_draft.core.evidence import Share

MIN_MEAN = 2  # a mean or a median of one value is that value: a line needs two to be one


def x_of_n(rate: Share) -> str:
    return f"{rate.count}/{rate.total}"


def share_of(rate: Share) -> float | None:
    return round(rate.count / rate.total, 3) if rate.total else None


# how much more often the rate happens than its baseline, 4 decimals
def lift(rate: Share, league: Share) -> float:
    return round((share_of(rate) or 0.0) - (share_of(league) or 0.0), 4)


def mean_of(values: Sequence[float], digits: int | None = None) -> float | None:
    if len(values) < MIN_MEAN:
        return None
    mean = fmean(values)
    return mean if digits is None else round(mean, digits)


def median_of(values: Sequence[int]) -> float | None:
    return median(values) if len(values) >= MIN_MEAN else None
