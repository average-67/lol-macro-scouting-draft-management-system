from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import AccuracyKind
from lol_draft.schemas.window import Windowed


class Flag(Out):
    """A call about one team that passed a held-out test: its numbers, the league's beside them."""

    kind: AccuracyKind = Field(
        description="The call, and the `kind` of its row in /api/accuracy (how sure the app is): "
        "ban_line: the team bans `subject` in a large share of its games; protect: opponents ban "
        "`subject`, one of the team's most played picks, more than the league does; "
        "after_win_red: after a win the team plays red; gd15, vision, wards_cleared, "
        "trait_*: a measure of the team (or the player `subject`) set apart from the league's."
    )
    subject: str | None = Field(
        description="A champion (ban_line, protect), a player (trait_*); null for a team call."
    )
    count: int = Field(
        description="Games the call counts (ban_line: banned it; protect: opponents banned it; "
        "after_win_red: played red after a win; measures: games with the measure)."
    )
    total: int = Field(
        description="The games it is over: the team's games in the window (after_win_red: its "
        "games after a win; trait_*: the player's games)."
    )
    league: Share | None = Field(
        description="The same count over every other team's games in the window; null for a "
        "measure."
    )
    value: float | None = Field(
        description="A measure's team (or player) mean, its unit in `kind` (gold, per minute, a "
        "share 0..1); null for a count."
    )
    league_value: float | None = Field(
        description="The league's mean of the same measure (the player's role for trait_*); null "
        "for a count."
    )


class FlagsOut(Windowed):
    """Every call about a team that held up on games the rule never saw."""

    flags: list[Flag] = Field(
        description="Fixed order of `kind` (ban_line, protect, after_win_red, gd15, vision, "
        "wards_cleared, trait_* in the trait order); a call with no support is left out; empty "
        "under 8 games."
    )
