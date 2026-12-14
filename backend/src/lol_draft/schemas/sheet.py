from pydantic import Field

from lol_draft.schemas.base import Out
from lol_draft.schemas.draft_habits import ChampionCount
from lol_draft.schemas.enums import Role
from lol_draft.schemas.matchup import BanAgainst
from lol_draft.schemas.players import Player
from lol_draft.schemas.scope import Scoped


class GameSlot(Out):
    """One game of a Fearless series: the team's most present champions in it."""

    game_number: int = Field(description="Game of the series, 1 to 5.")
    champions: list[ChampionCount] = Field(
        description="The 8 champions the team picked or banned most, most first: x = games of "
        "this number they picked or banned it; n = such games where it was not Fearless-locked."
    )


class RolePriority(Out):
    """The champions the team picks most in one role."""

    role: Role = Field(description="The role.")
    champions: list[ChampionCount] = Field(
        description="The team's 5 most picked champions in this role (the role it was played in "
        "most), most first (ties by name): x = games picked; n = their games."
    )


class SheetOut(Scoped):
    """The one-page draft sheet against one opponent, put together from stored answers only."""

    players: list[Player] = Field(description="The lineup with pools, top to support.")
    priority_by_role: list[RolePriority] = Field(description="One per role, top to support.")
    first_bans: list[ChampionCount] = Field(
        description="Banned in the first ban phase: x = games; n = their games; top 6."
    )
    first_picks: list[ChampionCount] = Field(
        description="Their first pick of the game: x = games; n = their games; top 6."
    )
    our_bans: list[BanAgainst] = Field(
        description="`team`'s 5 most frequent bans against `opponent`, as in /matchup."
    )
    their_bans: list[BanAgainst] = Field(
        description="`opponent`'s 5 most frequent bans against `team`, as in /matchup."
    )
    fearless_tracker: list[GameSlot] = Field(description="Games 1 to 5 of a series.")
