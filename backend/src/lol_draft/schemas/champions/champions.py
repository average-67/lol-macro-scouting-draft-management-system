from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.champions.draft_habits import ChampionCount
from lol_draft.schemas.champions.items import ItemCount
from lol_draft.schemas.enums import Role
from lol_draft.schemas.window import Windowed


class ChampionPlayer(Out):
    """One player of the team on the champion."""

    name: str = Field(description="Player name as the data gives it.")
    rate: Share = Field(description="count = games they played it in the role; total = its games.")


class TeamChampion(Out):
    """How the team plays one champion in one role: a record, never a forecast."""

    champion: str = Field(description="Champion name.")
    role: Role | None = Field(description="The role; null when none could be voted.")
    picked: Share = Field(
        description="count = games they picked it for the role; total = their games. Over its "
        "roles the counts add up to `picked` of /habits."
    )
    won: Share = Field(description="count = games won with it; total = its games.")
    blue: Share = Field(description="count = its games on blue side; total = its games.")
    first_pick: Share = Field(
        description="count = games it was the team's first pick; total = its games."
    )
    by_game_number: list[Share] = Field(
        description="Game 1..5 of a series (index 0 = game 1): count = games they picked it; "
        "total = their games of that number."
    )
    players: list[ChampionPlayer] = Field(description="Who played it, most games first.")
    played_with: list[ChampionCount] = Field(
        description="The team's other picks in those games, most games first (ties by name), top "
        "3; total = its games."
    )
    detail_games: int = Field(
        description="Its games with in-game detail: what the item and ultimate counts read. "
        "Recent patches can have results only."
    )
    first_item_clock_s: float | None = Field(
        description="Median game clock (seconds) of the first finished item bought, over the games "
        "with one (`total` of `first_items`); null under 2."
    )
    first_items: list[ItemCount] = Field(
        description="First finished items, most games first (ties by name), top 3; total = games "
        "with a finished item."
    )
    items: list[ItemCount] = Field(
        description="Finished items bought at any time, most games first (ties by name), top 6; "
        "total = `detail_games`."
    )
    ultimates_per_game: float | None = Field(
        description="Mean times its ultimate was used per game, over `detail_games`; null under 2 "
        "games, and for a champion whose R changes form, is a stance or a charge, is "
        "copied from an enemy (Sylas), or is ready again within seconds."
    )


class ChampionsOut(Windowed):
    """How a team plays each of its champions."""

    champions: list[TeamChampion] = Field(
        description="One per champion and role they picked it for, most games first (ties by name)."
    )
