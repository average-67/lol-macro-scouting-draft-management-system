from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import AccuracyKind


class WinEstimate(Out):
    """The team's chance of winning a game before the draft, from both teams' ratings and the side.

    The draft is not in it (the board adds it, see `BoardWin`); /api/accuracy has the
    `win_estimate` row.
    """

    kind: AccuracyKind = Field(
        default=AccuracyKind.win_estimate,
        description="The call: its row of this `kind` in /api/accuracy says whether it held up.",
    )

    chance: int = Field(
        description="`team`'s chance of winning a game, percent: midway between blue and red, for "
        "a game whose sides are not set."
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
    """The draft's term in the win chance and its test (`win_draft` in /api/accuracy)."""

    games: int = Field(description="Games the term was tested on: the latest season's.")
    used: bool = Field(
        description="True: the picks move the chance by the champions' strength gap; false: "
        "the chance is rating and side at every step."
    )
    gain: float = Field(
        description="The Brier score the term gained over rating and side on those games."
    )


class BoardWin(WinEstimate):
    """The win chance on the board: rating and side, moved by the picks made so far."""

    steps: list[WinStep] = Field(
        description="One per step from 1 to the next step: the chance with the picks of the "
        "steps up to it; `blue` and `red` are the last of them."
    )
    draft_change: DraftChange
