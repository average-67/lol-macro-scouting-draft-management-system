from pydantic import Field

from lol_draft.schemas.draft_habits import ChampionCount
from lol_draft.schemas.matchup import BanAgainst
from lol_draft.schemas.players import Player
from lol_draft.schemas.scope import Scoped


class SheetOut(Scoped):
    """The one-page draft sheet against one opponent, put together from stored answers only."""

    players: list[Player] = Field(description="The lineup with pools, top to support.")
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
