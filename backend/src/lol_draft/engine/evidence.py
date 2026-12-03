import math
from typing import Literal

from pydantic import BaseModel, ConfigDict, computed_field

Z95 = 1.959964
HABIT_MIN_N = 5
HABIT_MIN_LOW = 0.5
LIFT_GATE = 0.15


class Rate(BaseModel):
    """x events out of n chances; every number shown to a coach is one."""

    model_config = ConfigDict(frozen=True)

    x: int
    n: int
    unit: str

    @computed_field
    @property
    def label(self) -> str:
        return f"{self.x}/{self.n} {self.unit}"

    @computed_field
    @property
    def share(self) -> float | None:
        return self.x / self.n if self.n else None


def wilson(x: int, n: int) -> tuple[float, float]:
    """95% Wilson interval for x/n; (0, 1) when n is 0."""
    if n == 0:
        return 0.0, 1.0
    p = x / n
    z2 = Z95 * Z95
    centre = (p + z2 / (2 * n)) / (1 + z2 / n)
    half = Z95 * math.sqrt(p * (1 - p) / n + z2 / (4 * n * n)) / (1 + z2 / n)
    return max(0.0, centre - half), min(1.0, centre + half)


def is_habit(x: int, n: int) -> bool:
    return n >= HABIT_MIN_N and wilson(x, n)[0] >= HABIT_MIN_LOW


def shrink(x: float, n: int, prior: float, k: float) -> float:
    """A rate x/n pulled toward the prior rate with the weight of k games."""
    return (x + k * prior) / (n + k)


def shrink_mean(mean: float, n: int, prior: float, k: float) -> float:
    return (mean * n + prior * k) / (n + k)


def percent(share: float | None) -> str:
    return "n/a" if share is None else f"{round(share * 100)}%"


class Line(BaseModel):
    """One finding: the fact with its count, the league rate beside it, and what kind it is."""

    text: str
    rate: Rate
    baseline: Rate | None = None
    lift: float | None = None
    kind: Literal["habit", "meta", "description"] = "description"
    held: Literal["repeats", "new", "faded"] | None = None


def habit_line(text: str, rate: Rate, baseline: Rate | None) -> Line:
    """A team line counts as a habit only when it passes is_habit and beats the league by 0.15."""
    share, base = rate.share, baseline.share if baseline else None
    lift = None if share is None or base is None else round(share - base, 4)
    if not is_habit(rate.x, rate.n):
        return Line(text=text, rate=rate, baseline=baseline, lift=lift)
    if lift is not None and lift >= LIFT_GATE:
        return Line(text=text, rate=rate, baseline=baseline, lift=lift, kind="habit")
    suffix = f" — the league does this too ({percent(base)})"
    return Line(text=text + suffix, rate=rate, baseline=baseline, lift=lift, kind="meta")
