from pydantic import Field

from lol_draft.core.evidence import Claimed, Evidence, Rate
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import CheckKey, EvalKind, FactCode, NoteCode, Scope


class LeagueFact(Claimed):
    """A league fact measured once on 2025-26: context beside a team's numbers."""

    code: FactCode = Field(description="Which fact; the client words it.")
    rate: Rate = Field(description="The count behind it.")
    extra: dict[str, Rate] = Field(
        description="Further counts the fact names, by key (e.g. expected, baron); x from a "
        "stated share of n where the source gave a share."
    )


# walk-forward: features use only earlier games; the fit uses only the season before
class GateRow(Claimed):
    """One season's test: does the draft call winners better than the season record alone?

    `evidence` is repeats (test win_gate) when record_plus_draft's Wilson low is above
    record_only's Wilson high; untested when there is no earlier season to fit on; history
    otherwise.
    """

    season: int = Field(description="Season (year) the games were called in.")
    record_only: Rate = Field(
        description="x = games the better season record won; n = games where both teams had "
        "a season record and the records differed."
    )
    record_plus_draft: Rate = Field(
        description="x = games called right by record plus draft (champion win rates of the "
        "five picks), fitted on the season before; n = the same games; 0 of 0 when untested."
    )


class EvalRow(Out):
    """How often one kind of draft list held what teams really did, in one season."""

    season: int = Field(description="Season (year) of the scored games.")
    kind: EvalKind = Field(
        description="ban_in_list: the real ban was in the lists shown; ban_names_gone: names "
        "shown were gone by the end of the draft; pick_in_list: the real pick was in the list "
        "for its role; pick_first: it was the first shown; role_first: the role picked was the "
        "one shown first."
    )
    phase: int | None = Field(description="Draft phase, 1 or 2; null when not by phase.")
    scope: Scope = Field(description="Every list, or only the sure or the open ones.")
    shown: int = Field(description="Names shown per list in this test (5, or 1 for the first).")
    hit: Rate = Field(description="x = steps (or names) right; n = steps (or names) scored.")
    league: Rate | None = Field(
        description="The same for the league's plain list of the same length (most picked or "
        "banned in the last 60 games); null where there is no plain comparison."
    )


class StepHit(Out):
    """How often the list shown at one step of the 20-step draft held the real action."""

    step: int = Field(
        description="Step of the draft order, 1-20 (6 bans, 6 picks, 4 bans, 4 picks)."
    )
    hit: Rate = Field(
        description="x = drafts where the real ban (or the real pick, in its role's list) was in "
        "the five shown; n = drafts scored at this step, in the latest season only."
    )


class Evaluation(Out):
    """The draft-list test as the export keeps it: rows by season and test, hits by step."""

    rows: list[EvalRow] = Field(description="One row per season and test.")
    by_step: list[StepHit] = Field(description="One per draft step, 1-20; empty without a test.")


class TestNote(Out):
    """A test by key: what `test` in the answers names, with the numbers it measured."""

    key: CheckKey = Field(description="What `test` fields in the answers name.")
    evidence: Evidence = Field(
        description="repeats: it passed (win_gate: in the latest season); history: it did not; "
        "untested: it could not run."
    )
    values: dict[str, float] = Field(description="Bare numbers the test measured (r, pairs, ...).")
    rates: dict[str, Rate] = Field(description="Counts the test quotes, by key.")


class Note(Out):
    """A fixed note: its code and the numbers it quotes."""

    code: NoteCode = Field(description="Which note; the client words it.")
    values: dict[str, float] = Field(
        default={}, description="Bare numbers the note quotes (r, pairs, seasons, months)."
    )
    rates: dict[str, Rate] = Field(default={}, description="Counts the note quotes, by key.")


class ReferenceOut(Out):
    """League-wide answers: facts, the win gate, the draft-list test and the fixed notes."""

    league_facts: list[LeagueFact] = Field(description="League facts, fixed order.")
    win_gate: list[GateRow] = Field(description="One row per season, oldest first.")
    evaluation: list[EvalRow] = Field(
        description="The walk-forward test of the draft lists the API serves; empty when the "
        "export ran without it."
    )
    by_step: list[StepHit] = Field(
        description="The same test step by step over the latest season, 20 steps in draft order; "
        "empty when the export ran without it."
    )
    tests: list[TestNote] = Field(
        description="The tests behind the `test` fields of the answers, fixed order."
    )
    notes: list[Note] = Field(description="The fixed notes, fixed order.")
