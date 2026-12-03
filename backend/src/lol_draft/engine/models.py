from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from lol_draft.engine.evidence import Rate


class StrengthLine(BaseModel):
    """A pre-game strength line in words from season win records; no probability, no rating."""

    word: Literal["close", "clear_edge"] | None
    reason: Literal["too_few_games", "no_shared_league"] | None = None
    favourite: str | None = None
    records: dict[str, Rate]
    word_held: Rate | None = None
    text: str


class PoolEntry(BaseModel):
    champion: str
    rate: Rate  # games on the champion out of the player's season games


class RosterPlayer(BaseModel):
    name: str
    role: str | None
    games: int
    thin: bool  # fewer than 10 season games: most of their picks will be outside this pool
    pool: list[PoolEntry]
    note: str | None = None


class Roster(BaseModel):
    players: list[RosterPlayer]
    kept: int | None  # core five kept from the previous event, out of 5
    note: str | None = None


class Window(BaseModel):
    """The board's window: the current and previous patch, all leagues, games before up_to."""

    patches: list[str]
    leagues: list[str]
    games: int
    thin: bool  # fewer than 15 games
    up_to: datetime


class ChampionRate(BaseModel):
    champion: str
    rate: Rate
    label: str


class Option(BaseModel):
    """A candidate for the next step. Tags are the reasons; the order is the ranking."""

    champion: str
    tags: list[str]
    reasons: list[str]
    player: str | None = None
    presence: Rate | None = None
