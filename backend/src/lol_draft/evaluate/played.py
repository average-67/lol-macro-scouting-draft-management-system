# One drafted game as the draft-list tests read it, with what was known before it.

from dataclasses import dataclass, field
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from lol_draft.dao.counters import CounterDao


# a seat of the previous game of the series: the player's name and his champions, oldest first
@dataclass(frozen=True)
class Past:
    handle: str
    history: tuple[str, ...]


@dataclass(frozen=True)
class Played:
    draft: list[dict]
    lineup: dict[tuple[str, str], str]
    locked: set[str]
    bans: dict[tuple[str, str], set[str]]
    series: str
    season: int
    previous: dict[str, dict[str, Past]] = field(default_factory=dict)  # team -> role -> seat
    history: dict[str, tuple[str, ...]] = field(default_factory=dict)  # player -> champions
    lanes: dict[tuple[str, str], tuple[str, float]] = field(default_factory=dict)
    lane_counts: CounterDao | None = None  # the lane model fitted on the games before this one
    number: int = 0  # place of the game in its series
    before: tuple[tuple[str, str | None], ...] = ()  # (team, champion) by step, previous game
