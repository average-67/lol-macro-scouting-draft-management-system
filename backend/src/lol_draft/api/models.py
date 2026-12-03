from datetime import date, datetime

from pydantic import BaseModel


class Health(BaseModel):
    status: str
    games: int
    teams: int
    first: date | None
    last: date | None
    as_of: datetime


class TeamEntry(BaseModel):
    slug: str
    name: str
    season: int | None
    events: list[str]  # this season's events, latest last
    games: int  # games this season


class ChampionEntry(BaseModel):
    name: str
    icon: str  # Data Dragon square icon key


class GameSummary(BaseModel):
    number: int
    blue: str
    red: str
    winner: str | None
    picks: dict[str, list[str]]  # team slug -> picks in draft order
    bans: dict[str, list[str | None]]  # team slug -> bans in draft order, None = missed


class SeriesSummary(BaseModel):
    key: str  # date-teamA-teamB, slugs in alphabetical order
    date: date
    event: str
    opponent: str
    games: list[GameSummary]


class ErrorOut(BaseModel):
    code: str
    message: str
