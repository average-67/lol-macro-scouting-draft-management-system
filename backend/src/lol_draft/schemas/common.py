from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import Side, SuggestionAction, WhyCode


class Compared(Out):
    """One share of the team beside the league's."""

    team: Share = Field(description="The team's count over its chances in scope.")
    league: Share = Field(
        description="The same over the same leagues' games the team did not play, both sides."
    )


class LevelClock(Out):
    """When a player reached one level, beside the league in the role."""

    level: int = Field(description="6, 11 or 16.")
    clock_s: float | None = Field(
        description="Median game clock (seconds) when they reached it, over the games they did; "
        "null under 2."
    )
    league_clock_s: float | None = Field(
        description="The same over the players in the role in the same leagues' games the team did "
        "not play; null under 2."
    )
    games: Share = Field(
        description="count = games they reached it; total = their games in scope with in-game "
        "detail."
    )


class Suggestion(Out):
    """One ranked suggestion row: its subject, what to do, the team's own count behind it."""

    subject: str = Field(description="What the suggestion is about: a champion.")
    action: SuggestionAction = Field(description="What it says to do about the subject.")
    rate: Share = Field(
        description="count/total of the unit given: the team's own count behind it."
    )
    elsewhere: Share | None = Field(
        default=None,
        description="The same count over the team's games against every other opponent, in the "
        "same unit (not the league's); null where there is no baseline for it.",
    )
    league: Share | None = Field(
        default=None,
        description="The same count over the window's games the team did not play, in the same "
        "unit; null where the row has no league count.",
    )
    side: Side | None = Field(
        default=None, description="The side the habit is on; null when it has none."
    )
    why: WhyCode | None = Field(default=None, description="The rule that fired.")
