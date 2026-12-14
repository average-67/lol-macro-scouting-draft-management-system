from pydantic import Field

from lol_draft.core.evidence import Claimed, Rate
from lol_draft.schemas.base import Out
from lol_draft.schemas.scope import Scoped


class BySide(Out):
    """One rate per map side."""

    blue: Rate = Field(description="On blue side.")
    red: Rate = Field(description="On red side.")


class JungleOut(Scoped, Claimed):
    """Where the team's jungler starts, read against the league: league context first."""

    split: str = Field(description="The team's latest home league split in scope.")
    league: BySide = Field(
        description="That split: x = teamgames whose jungler started on the top half (at 95 "
        "s); n = teamgames with a known start."
    )
    team: Rate = Field(
        description="The team's season in scope: x = top-half starts; n = games with a known start."
    )
