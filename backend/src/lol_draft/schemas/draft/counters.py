from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import Role


class LaneCounter(Out):
    """A champion expected to be stronger in lane at 15:00 than the asked champion."""

    champion: str = Field(description="The champion expected to be stronger in the lane.")
    edge_gold: int = Field(
        description="Expected lane gold lead at 15:00 over the asked champion, 250 or more: "
        "mostly the two champions' own lane strength, shrunk toward 0, plus a small matchup part."
    )
    lane_games: int = Field(
        description="This champion's games in the role: the sample behind its lane strength."
    )
    own_games: int = Field(description="The asked champion's games in the role.")
    met: Share = Field(
        description="count = meetings where the asked champion was behind at 15:00; total = "
        "meetings "
        "of the two in this role (0 when they never met)."
    )


class LaneCounters(Out):
    """The champions expected to be stronger in lane at 15:00 than one champion, by 250+ gold.

    `test` is lane_flag: how often the flagged champion led its lane at 15:00 in later games.
    """

    champion: str = Field(description="The asked champion.")
    role: Role = Field(description="The role asked, or the champion's main role.")
    stronger: list[LaneCounter] = Field(description="Biggest expected lead first, ties by name.")
