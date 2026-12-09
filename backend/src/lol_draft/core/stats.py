# LoL-only helpers on top of core/evidence.py: shrinkage and the x/n text.

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from lol_draft.core.evidence import Rate


def shrink_mean(mean: float, n: int, prior: float, k: float) -> float:
    return (mean * n + prior * k) / (n + k)


def x_of_n(rate: Rate) -> str:
    return f"{rate.x}/{rate.n} {rate.unit}"


def share_of(rate: Rate) -> float | None:
    return round(rate.x / rate.n, 3) if rate.n else None
