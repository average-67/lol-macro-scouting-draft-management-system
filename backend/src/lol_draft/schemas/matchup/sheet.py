from pydantic import Field

from lol_draft.schemas.champions.draft_habits import ChampionCount
from lol_draft.schemas.common import Suggestion
from lol_draft.schemas.matchup.flags import Flag
from lol_draft.schemas.players import Player
from lol_draft.schemas.window import Windowed


class SheetOut(Windowed):
    """The one-page draft sheet against one opponent, put together from the other answers."""

    players: list[Player] = Field(description="The lineup with pools, top to support.")
    first_bans: list[ChampionCount] = Field(
        description="Banned in the first ban phase: count = games; total = their games; top 6."
    )
    first_picks: list[ChampionCount] = Field(
        description="Their first pick of the game: count = games; total = their games; top 6."
    )
    team_bans: list[Suggestion] = Field(
        description="`team`'s 5 most frequent bans against `opponent`, as in /matchup."
    )
    opponent_bans: list[Suggestion] = Field(
        description="`opponent`'s 5 most frequent bans against `team`, as in /matchup."
    )
    flags: list[Flag] = Field(description="The team's held-up calls of the window, as in /flags.")
