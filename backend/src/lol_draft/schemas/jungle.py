from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out


class BySide(Out):
    """One rate per map side."""

    blue: Share = Field(description="On blue side.")
    red: Share = Field(description="On red side.")


class Jungle(Out):
    """Where the team's jungler starts, read against the league: league context first."""

    split: str = Field(description="The team's latest home league split in scope.")
    league: BySide = Field(
        description="That split: count = teamgames whose jungler started on the top half (at 95 "
        "s); total = teamgames with a known start, both over the games the team did not play."
    )
    team: Share = Field(
        description="The team's season in scope: count = top-half starts; total = games with a "
        "known start."
    )
