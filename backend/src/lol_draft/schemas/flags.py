from pydantic import Field

from lol_draft.core.evidence import Claimed, Rate
from lol_draft.schemas.enums import FlagRule
from lol_draft.schemas.scope import Scoped


class Flag(Claimed):
    """A champion the team takes in a large share of its games: its own line."""

    subject: str = Field(description="Champion name.")
    why: FlagRule = Field(
        description="ban_line: they ban it; pick_line: they pick it. A ban line repeats "
        "(`evidence`); a pick line stays history."
    )
    rate: Rate = Field(
        description="x = games they banned (or picked) it; n = their games in the window; "
        "`series_count` on a ban line."
    )
    league: Rate = Field(
        description="The same count over every other team's games in the window, x/n teamgames."
    )
    threshold: float = Field(
        description="The share of their games (0 to 1) the line had to reach: the one setting."
    )


class FlagsOut(Scoped):
    """Lines a team repeats: champions banned or picked in 30% or more of 8+ games."""

    flags: list[Flag] = Field(
        description="Largest share first (ties by champion, ban lines before pick lines); empty "
        "under 8 games or when no champion reaches the threshold."
    )
