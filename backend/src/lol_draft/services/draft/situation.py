from dataclasses import dataclass, field
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Sequence

    from lol_draft.core.draft.pools import Kind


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
    picked: dict[str, list[tuple[str, str | None]]]
    lineups: dict[str, dict[str, Seat]]
    series_bans: dict[str, frozenset[str]] = field(default_factory=dict)
    same_turn: str | None = None


def took_at(previous: Sequence[tuple[str, str | None]], starts: str, seq: int) -> str | None:
    if len(previous) < seq or previous[0][0] != starts:
        return None
    return previous[seq - 1][1]
