from typing import TYPE_CHECKING

if TYPE_CHECKING:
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


MIN_MEAN = 2  # a mean or a median of one value is that value: a line needs two to be one
