# What a player trait measures, one function per trait over the player's game row and, for a lead,
# the lane opponent's row. The same code serves the answers and `lol-draft evaluate`.

from collections.abc import Callable
from dataclasses import dataclass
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
        TraitSpec(TraitKey(f"{name}_diff_{m}"), _lead(f"{column}{m}"))
        for name, column in (("cs", "cs_at_"), ("xp", "xp_at_"), ("gold", "gold_"))
        for m in (10, 15, 20)
    ),
)
