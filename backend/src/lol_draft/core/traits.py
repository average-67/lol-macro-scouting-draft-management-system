# What a player trait measures, one function per trait over the player's game row and, for a lead,
# the lane opponent's row. The same code serves the answers and `lol-draft evaluate`.

import math
from collections.abc import Callable
from dataclasses import dataclass
from statistics import fmean
from typing import Any

from lol_draft.core.maps import MIN_MINUTES
from lol_draft.schemas.enums import TraitKey

type Row = dict[str, Any]
type Measure = Callable[[Row, Row | None], float | None]

MIN_GAMES = 8  # games of a player in an event for the repeat test (the thin mark)


@dataclass(frozen=True, slots=True)
class TraitSpec:
    key: TraitKey
    measure: Measure
    needs_opponent: bool = False


def _per_minute(column: str) -> Measure:
    def measure(r: Row, _: Row | None) -> float | None:
        value, minutes = r.get(column), r.get("minutes")
        if value is None or not minutes or minutes < MIN_MINUTES:
            return None
        return value / minutes

    return measure


def _column(column: str) -> Measure:
    return lambda r, _: r.get(column)


def _lead(column: str) -> Measure:
    def measure(r: Row, opponent: Row | None) -> float | None:
        mine, theirs = r.get(column), None if opponent is None else opponent.get(column)
        return None if mine is None or theirs is None else mine - theirs

    return measure


SPECS = (
    TraitSpec(TraitKey.vision_per_min, _per_minute("vision_score")),
    TraitSpec(TraitKey.wards_cleared_per_min, _per_minute("wards_cleared")),
    TraitSpec(TraitKey.damage_share, _column("damage_share")),
    TraitSpec(TraitKey.cs_per_min_15, _column("cs_15")),
    *(
        TraitSpec(TraitKey(f"{name}_diff_{m}"), _lead(f"{column}{m}"), needs_opponent=True)
        for name, column in (("cs", "cs_at_"), ("xp", "xp_at_"), ("gold", "gold_"))
        for m in (10, 15, 20)
    ),
)


# Spearman's rank correlation, ties by average rank; none under three pairs or without spread
def spearman(xs: list[float], ys: list[float]) -> float | None:
    if len(xs) < 3 or len(xs) != len(ys):  # noqa: PLR2004
        return None
    a, b = _ranks(xs), _ranks(ys)
    ma, mb = fmean(a), fmean(b)
    sa = math.sqrt(sum((x - ma) ** 2 for x in a))
    sb = math.sqrt(sum((y - mb) ** 2 for y in b))
    if not sa or not sb:
        return None
    return sum((x - ma) * (y - mb) for x, y in zip(a, b, strict=True)) / (sa * sb)


def _ranks(values: list[float]) -> list[float]:
    order = sorted(range(len(values)), key=values.__getitem__)
    out = [0.0] * len(values)
    i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and values[order[j + 1]] == values[order[i]]:
            j += 1
        for k in range(i, j + 1):
            out[order[k]] = (i + j) / 2 + 1
        i = j + 1
    return out


# the values with the least-squares line on `control` taken out
def residuals(values: list[float], control: list[float]) -> list[float]:
    mv, mc = fmean(values), fmean(control)
    var = sum((c - mc) ** 2 for c in control)
    slope = (
        sum((c - mc) * (v - mv) for c, v in zip(control, values, strict=True)) / var if var else 0.0
    )
    return [v - mv - slope * (c - mc) for c, v in zip(control, values, strict=True)]
