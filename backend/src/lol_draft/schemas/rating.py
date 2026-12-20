from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import AccuracyKind


class WinEstimate(Out):
    """The team's chance of winning a game before the draft, from both teams' ratings and the side.

    The draft adds nothing to it; /api/accuracy has the `win_estimate` row.
    """

    kind: AccuracyKind = Field(
        default=AccuracyKind.win_estimate,
        description="The call: its row of this `kind` in /api/accuracy says whether it held up.",
    )

    blue: int = Field(description="`team`'s chance of winning a game on blue, percent.")
    red: int = Field(description="`team`'s chance of winning a game on red, percent.")
    records: dict[str, Share] = Field(
        description="Team slug -> the games its rating was built from, all seasons up to the "
        "latest one of `team`: count = games won; total = games played."
    )


class WinStep(Out):
    """The win chance at one step of the draft."""

    step: int = Field(description="Draft step, 1 to 20.")
    blue: int = Field(description="The first team's chance on blue at this step, percent.")
    red: int = Field(description="The first team's chance on red at this step, percent.")


class DraftChange(Out):
    """What the draft did to the win chance in the games tested."""

    games: int = Field(description="Games tested: the draft's champions added to rating and side.")
    none_seen: bool = Field(
        description="True: the draft moved the chance in none of the leagues tested, so the "
        "numbers stay the same at every step."
    )


class BoardWin(WinEstimate):
    """The win chance on the board: rating and side at each draft step, unmoved by the picks."""

    steps: list[WinStep] = Field(
        description="One per step from 1 to the next step, equal to blue and red: no draft "
        "effect is proven."
    )
    draft_change: DraftChange
