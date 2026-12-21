from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import AccuracyKind, AccuracyResult, HistoryKind, SampleUnit


class AccuracyRow(Out):
    """How often one call the app makes came true on games its rule never saw."""

    kind: AccuracyKind = Field(
        description="The call. A flag with the same `kind` in /api/teams/{team}/flags is this call."
    )
    ours: Share | None = Field(
        description="count = times the call came true; total = times it was tried; null when no "
        "count was made (too_few_games, or a test that is not a hit count)."
    )
    guess: Share | None = Field(
        description="The same tries answered by a plain guess (the league's favourites, a coin, "
        "the team's last games): equal total to `ours`; null when `ours` is null."
    )
    sample: int | None = Field(
        description="How many the test scored when `ours` carries no count: `sample_unit` says "
        "what (games, tries, or pairs of one player's consecutive events); null when `ours` has "
        "the count or the test could not run."
    )
    sample_unit: SampleUnit | None = Field(description="What `sample` counts; null with it.")
    better: bool = Field(
        description="True when the held-out test passed (`result` holds_up): ours beat the guess."
    )
    result: AccuracyResult = Field(
        description="holds_up: the call is a flag; record_only: tested, does not predict the next "
        "games, shown as what happened; too_few_games: too few games to test."
    )


class AccuracyOut(Out):
    """How sure the app is of each call, and what it shows only as a record."""

    rows: list[AccuracyRow] = Field(
        description="One per served call, fixed order: the draft lists, then the macro and win "
        "calls, then the research-only rows."
    )
    history_only: list[HistoryKind] = Field(
        description="Served numbers shown as a record, never as a forecast, with no test."
    )
