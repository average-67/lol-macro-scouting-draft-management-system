from dataclasses import dataclass, field
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Sequence

    from lol_draft.core.draft import Kind


# a lineup seat: the key the counts know the player by, and the name a reason shows
@dataclass(frozen=True, slots=True)
class Seat:
    player: str
    name: str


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
    same_turn: str | None = None  # what the team took at this step of the previous game


# (team, champion) of each step of the previous game and of this one: a team that bans first again
# tends to repeat its order, one that now bans second does not
def took_at(previous: Sequence[tuple[str, str | None]], starts: str, seq: int) -> str | None:
    if len(previous) < seq or previous[0][0] != starts:
        return None
    return previous[seq - 1][1]
