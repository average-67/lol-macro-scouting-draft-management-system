from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import MissReason, StepKind


class ReplayStep(Out):
    """One step of the draft the team acted at: the board's call against what it did."""

    step: int = Field(
        description="Step of the draft order, 1-20 (6 bans, 6 picks, 4 bans, 4 picks)."
    )
    kind: StepKind = Field(description="ban or pick.")
    shown: list[str] = Field(
        description="The board's call before the step: the five most likely bans, or the five "
        "most likely picks for the role the team then filled; empty when the step was not scored."
    )
    played: list[str] = Field(
        description="The champion the team took, one name; empty for a ban left empty."
    )
    hit: bool | None = Field(
        description="True when `shown` holds the champion in `played`; null when the step was "
        "not scored."
    )
    place: int | None = Field(
        description="Place of `played` on our whole list, 1 the likeliest; null when the step "
        "was not scored or the champion was not on it.",
    )
    miss: MissReason | None = Field(
        description="Why it was not in the five; null when it was, or the step was not "
        "scored. close: 6th to 10th on our list; new_to_player: the player had not picked it "
        "before; rare_ban: not banned in the phase in the last 60 games; unseen: never picked "
        "or banned before; other: further down our list.",
    )
    running: Share = Field(
        description="count = scored steps hit so far in the series, this step included; total = "
        "scored "
        "steps so far, in game and step order."
    )


class ReplayGame(Out):
    """One game of the series: the team's steps in draft order."""

    game_number: int = Field(description="Place in the series, 1-5.")
    first_pick: bool = Field(description="True when the team had first selection.")
    steps: list[ReplayStep] = Field(description="The team's steps, in draft order.")


class ReplayOut(Out):
    """A series' drafts replayed: the board's call at each of the team's steps."""

    key: str = Field(description="The series, the `date-team-team` key of /history.")
    date: str = Field(description="Date of the series' first game, YYYY-MM-DD.")
    opponent: str = Field(description="The opponent's team slug.")
    hit: Share = Field(
        description="count = scored steps hit; total = scored steps, over the series; the last "
        "`running` of its last step."
    )
    games: list[ReplayGame] = Field(description="The games in play order.")
