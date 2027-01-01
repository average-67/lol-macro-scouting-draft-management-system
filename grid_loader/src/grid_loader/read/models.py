from collections import Counter
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, NamedTuple

if TYPE_CHECKING:
    from datetime import datetime

type Json = dict[str, Any]
type Numbers = dict[str, Any]
type Assists = Counter[tuple[str, str]]


class DraftStep(NamedTuple):
    action: str
    team: str | None
    champion: str | None


@dataclass(slots=True)
class Team:
    grid_id: str
    name: str | None
    side: str
    is_winner: bool
    numbers: Numbers = field(default_factory=dict)
    stats: str | None = None


@dataclass(slots=True)
class Player:
    grid_id: str
    team: str
    name: str | None
    champion: str
    role: str | None = None
    numbers: Numbers = field(default_factory=dict)
    stats: str | None = None


@dataclass(slots=True)
class Game:
    grid_id: str
    match: str
    number: int
    event: str
    stage: str | None
    patch: str | None
    started_at: datetime
    is_hackathon: bool
    teams: list[Team]
    players: list[Player] = field(default_factory=list)
    best_of: int | None = None
    seconds: int | None = None
    draft: dict[int, DraftStep] = field(default_factory=dict)
    assists: Assists = field(default_factory=Counter)

    @property
    def team_ids(self) -> frozenset[str]:
        return frozenset(t.grid_id for t in self.teams)


@dataclass(frozen=True, slots=True)
class Listing:
    event: str
    stage: str | None
    group: str | None
    best_of: int | None
    starts_at: datetime
    teams: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class State:
    is_valid: bool
    is_finished: bool
    scores: dict[str, int]
    has_numbers: bool
    games: list[Game]
