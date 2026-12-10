from pydantic import Field

from lol_draft.core.evidence import Rate
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import Role


class LaneAnswer(Out):
    """A champion expected to lead the asked champion's lane by 250+ gold at 15:00."""

    champion: str = Field(description="The champion expected to lead the lane.")
    edge_gold: int = Field(
        description="Expected lane gold lead at 15:00 over the asked champion, 250 or more: "
        "mostly the two champions' own lane strength, shrunk toward 0, plus a small matchup part."
    )
    lane_games: int = Field(
        description="This champion's games in the role: the sample behind its lane strength."
    )
    own_games: int = Field(description="The asked champion's games in the role.")
    met: Rate = Field(
        description="x = meetings where the asked champion was behind at 15:00; n = meetings "
        "of the two in this role (0 when they never met)."
    )


class LaneAnswers(Out):
    """The champions expected to win one champion's lane by 250+ gold at 15:00."""

    champion: str = Field(description="The asked champion.")
    role: Role = Field(description="The role asked, or the champion's main role.")
    leaders: list[LaneAnswer] = Field(description="Biggest expected lead first, ties by name.")
