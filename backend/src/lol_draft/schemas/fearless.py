from pydantic import Field

from lol_draft.core.evidence import Claimed, Rate
from lol_draft.schemas.scope import Scoped


class BucketRow(Claimed):
    """One of the team's most present champions, by game of the series, beside the league."""

    champion: str = Field(description="Champion name.")
    total: int = Field(description="Games they picked or banned it in scope: the sort order.")
    team: list[Rate] = Field(
        description="Game 1..5 of a series (index 0 = game 1): x = games they picked or banned "
        "it; n = their games of that number where it was not Fearless-locked."
    )
    league: list[Rate] = Field(description="The same over every other team-game in scope.")


class FearlessOut(Scoped):
    """How the team's most present champions hold up through a Fearless series."""

    champions: list[BucketRow] = Field(
        description="The 8 champions they picked or banned most, most first (ties by name)."
    )
