from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import AccuracyKind, Side
from lol_draft.schemas.window import Windowed


class Flag(Out):
    """A call about one team that passed a held-out test: its numbers, the league's beside them."""

    kind: AccuracyKind = Field(
        description="The call, and the `kind` of its row in /api/accuracy (how sure the app is): "
        "after_loss_first_pick: what the team does about first pick after a loss; gd15, "
        "vision, wards_cleared, "
        "trait_*: a measure of the team (or the player `subject`) set apart from the league's."
    )
    subject: str | None = Field(description="A player (trait_*); null for a team call.")
    side: Side | None = Field(description="The side the call is on; null when it has none.")
    count: int = Field(
        description="Games the call counts ("
        "after_loss_first_pick: picked first after a loss; measures: games with the measure)."
    )
    total: int = Field(
        description="The games it is over: the team's games in the window (after_loss_first_pick: "
        "its last 20 games after a loss; trait_*: the player's games)."
    )
    league: Share | None = Field(
        description="The same count over the window's games the team did not play; null for a "
        "measure."
    )
    value: float | None = Field(
        description="A measure's team (or player) mean, its unit in `kind` (gold, per minute, a "
        "share 0..1); null for a count."
    )
    league_value: float | None = Field(
        description="The mean of the same measure (the player's role for trait_*) over the games "
        "the team did not play; null for a count, and under 2 such games."
    )


class FlagsOut(Windowed):
    """Every call about a team that held up on games the rule never saw."""

    flags: list[Flag] = Field(
        description="Fixed order of `kind` (after_loss_first_pick, gd15, vision, "
        "wards_cleared, trait_* in the trait order); a call with no support is left out; empty "
        "under 8 games."
    )
