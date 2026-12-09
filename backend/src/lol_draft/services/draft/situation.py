from dataclasses import dataclass, field
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from lol_draft.core.draft import Kind


# a lineup seat: the key the counts know the player by, and the name a reason shows
@dataclass(frozen=True, slots=True)
class Seat:
    player: str
    name: str


# one draft step as the drafter sees it
@dataclass(frozen=True, slots=True)
class Situation:
    team: str
    opponent: str
    kind: Kind
    phase: int
    seq: int
    gone: frozenset[str]
    picked: dict[str, list[tuple[str, str | None]]]  # team -> (champion, role), in order
    lineups: dict[str, dict[str, Seat]]  # team -> role -> player
    series_bans: dict[str, frozenset[str]] = field(default_factory=dict)  # earlier games
