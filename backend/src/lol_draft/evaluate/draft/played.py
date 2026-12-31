from dataclasses import dataclass, field
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from lol_draft.services.draft.lists.counters import Counters


@dataclass(frozen=True)
class Past:
    handle: str
    history: tuple[str, ...]


@dataclass(frozen=True)
class Played:
    draft: list[dict]
    lineup: dict[tuple[str, str], str]
    locked: set[str]
    bans: dict[tuple[int, str], set[str]]
    series: int
    season: int
    previous: dict[str, dict[str, Past]] = field(default_factory=dict)
    history: dict[str, tuple[str, ...]] = field(default_factory=dict)
    lanes: dict[tuple[str, str], tuple[str, float]] = field(default_factory=dict)
    lane_counts: Counters | None = None
    number: int = 0
    before: tuple[tuple[str, str | None], ...] = ()
