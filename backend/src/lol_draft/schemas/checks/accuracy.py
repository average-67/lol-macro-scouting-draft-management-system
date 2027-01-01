from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import (
    AccuracyKind,
    AccuracyResult,
    AccuracyUse,
    MissReason,
    SampleUnit,
    StepKind,
)


class AccuracyRow(Out):
    """How often one thing the app shows came true on games its rule never saw."""

    kind: AccuracyKind = Field(
        description="The call. A flag with the same `kind` in /api/teams/{team}/flags is this call."
    )
    ours: Share | None = Field(
        description="count = times it came true; total = times it was tried. For `use` check: "
        "count = records equal to GRID's own totals, total = records compared. null when no count "
        "was made (too_few_games, or a test that is not a hit count)."
    )
    guess: Share | None = Field(
        description="The same question answered by a plain guess (the league's favourites, what "
        "all teams do, the team's last games). Its total can differ from `ours` when the two arms "
        "are different games; null for a check and when `ours` is null."
    )
    sample: int | None = Field(
        description="How many the test scored when `ours` carries no count: `sample_unit` says "
        "what (games or tries); null when `ours` has the count or the test could not run."
    )
    sample_unit: SampleUnit | None = Field(description="What `sample` counts; null with it.")
    better: bool = Field(
        description="True for a call whose test passed (`result` holds_up): ours beat the guess. "
        "Always false for history and check rows."
    )
    result: AccuracyResult = Field(
        description="holds_up: the call is a flag; record_only: tested, does not tell the next "
        "game; too_few_games: too few games to test."
    )
    use: AccuracyUse = Field(
        description="call: the app says it about the next game; history: the app shows it only as "
        "what happened, and the test says it does not tell the next game; check: a record "
        "compared with GRID's own totals."
    )
    strong_teams: bool = Field(
        description="True when the call beats what all teams (or all players in the role) do, but "
        "not what teams with the same record do: mostly because strong teams do it."
    )


class StepOutcome(Out):
    """Where the champion a team took stood on our list, over the drafts of the latest season."""

    kind: StepKind = Field(description="ban or pick.")
    phase: int = Field(description="Draft phase, 1 or 2.")
    miss: MissReason | None = Field(
        description="null: among our five names; else why it was not (the `miss` of /replay)."
    )
    steps: Share = Field(
        description="count = steps that ended so; total = scored steps of the kind and phase."
    )


class AccuracyOut(Out):
    """How sure the app is of each call, and what it shows only as history."""

    rows: list[AccuracyRow] = Field(
        description="One per tested item, fixed order: the draft lists, then the other calls, "
        "the history items and the record checks."
    )
    steps: list[StepOutcome] = Field(
        description="The draft lists step by step: how often the champion was in our five, then "
        "the misses by reason, for each kind and phase; the counts of one add up to its total."
    )
