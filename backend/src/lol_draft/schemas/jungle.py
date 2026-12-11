from pydantic import Field

from lol_draft.core.evidence import Rate
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import JungleVerdict


class BySide(Out):
    """One rate per map side."""

    blue: Rate = Field(description="On blue side.")
    red: Rate = Field(description="On red side.")


class FollowUp(Out):
    """Where the league's junglers took their first scuttle after each start."""

    top_start: Rate = Field(
        description="x = first scuttles on the bottom side; n = top-half starts with a scuttle."
    )
    bottom_start: Rate = Field(
        description="x = first scuttles on the top side; n = bottom-half starts with a scuttle."
    )


class JungleOut(Out):
    """Where the team's jungler starts, read against the league: league context first."""

    split: str = Field(description="The team's latest home league split in scope.")
    league: BySide = Field(
        description="That split: x = team-games whose jungler started on the top half (at 95 "
        "s); n = team-games with a known start."
    )
    team: Rate = Field(
        description="The team's season in scope: x = top-half starts; n = games with a known start."
    )
    verdict: JungleVerdict = Field(
        description="like_league unless 30+ season games and the gap to the league's split and "
        "side rates passes a 5% false discovery rate across the league-season's teams. A history, "
        "not a tested habit: too few teams pass the gate on half a season to test whether it "
        "repeats (docs/evaluation.md)."
    )
    follow_up: FollowUp = Field(description="That league and season: start side to first scuttle.")
