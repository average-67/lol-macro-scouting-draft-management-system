# The same text in both apps but the imports and the action values: change both together.

from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import Side, SuggestionAction, WhyCode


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
        "same unit (not the league's); null where no baseline is stored for it.",
    )
    league: Share | None = Field(
        default=None,
        description="The same count over every other team's games in the window, in the same "
        "unit; null where the row has no league count.",
    )
    side: Side | None = Field(
        default=None, description="The side the habit is on; null when it has none."
    )
    why: WhyCode | None = Field(default=None, description="The rule that fired.")
