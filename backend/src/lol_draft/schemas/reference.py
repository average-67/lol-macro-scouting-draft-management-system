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


class EvalRow(Out):
    """One held-out test with counts: how often an earlier rule named what came next."""

    key: CheckKey = Field(
        description="The test key a `test` value names: draft_lists for the draft lists, "
        "draft_team_list for the same against the team's last 15 games, next_game for the "
        "ledger's next-game shortlist, instead for its `instead` picks, comfort_left for its "
        "`left` count, win_gate for the season record against record plus draft."
    )
    kind: EvalKind = Field(
        description="ban_in_list: the real ban was in the lists shown; ban_names_gone: names "
        "shown were gone by the end of the draft; pick_in_list: the real pick was in the list "
        "for its role; pick_first: it was the first shown; role_first: the role picked was the "
        "one shown first; next_game_in_list: the real pick was among the 10 shown for its role "
        "by the ledger's next-game shortlist; instead_in_list: the real pick of a player with "
        "a pool champion gone was among the 3 shown instead; off_pool_when_short: the pick of a "
        "player with 1 or no open pool champion was outside his pool; win_gate: the better season "
        "record, or record plus draft fitted on the season before, called the winner."
    )
    season: int = Field(description="Season (year) of the scored games.")
    phase: int | None = Field(description="Draft phase, 1 or 2; null when not by phase.")
    lists: Scope | None = Field(
        description="Every list, or only the sure or the open ones; null for win_gate."
    )
    shown: int | None = Field(
        description="Names shown per list in this test (5, or 1 for the first); null for win_gate."
    )
    hit: Rate = Field(
        description="x = steps (or names) right; n = steps (or names) scored. win_gate: games "
        "called right by record plus draft; 0 of 0 when there is no earlier season to fit on."
    )
    league: Rate | None = Field(
        description="The same for the league's plain list of the same length (most picked or "
        "banned in the last 60 games); next_game_in_list: the player's 10 most-played champions "
        "still open; instead_in_list: the league's 3 most picked open champions in the role; "
        "off_pool_when_short: the same for every pick by a player of 10+ games; "
        "off_pool_when_short: the same for every pick by a player of 10+ games; "
        "win_gate: the better season record alone; null where "
        "there is no plain comparison."
    )
    gain: float | None = Field(description="hit x/n minus league x/n; null: nothing to test.")
    gain_low: float | None = Field(
        description="95% interval of the gain, low end (resampling whole series); null: none."
    )
    gain_high: float | None = Field(description="95% interval of the gain, high end.")
    evidence: Evidence = Field(
        description="repeats when the gain's 95% interval is above 0 (win_gate: record plus "
        "draft's 95% Wilson low above the record's high); history when it is not; untested: "
        "there is nothing to test."
    )
    team: Rate | None = Field(
        default=None,
        description="The same for the list of the team's own last 15 games (test draft_team_list; "
        "picks in the role or bans in the phase, ties by the league list); null for win_gate.",
    )
    team_gain: float | None = Field(
        default=None, description="hit x/n minus team x/n; null where team is null."
    )
    team_gain_low: float | None = Field(
        default=None, description="95% interval of team_gain, low end (resampling whole series)."
    )
    team_gain_high: float | None = Field(
        default=None, description="95% interval of team_gain, high end."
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
    """League-wide answers: facts, the held-out tests and the fixed notes."""

    league_facts: list[LeagueFact] = Field(description="League facts, fixed order.")
    evaluation: list[EvalRow] = Field(
        description="The held-out tests with counts (docs/evaluation.md): the win gate, one row "
        "per season, then the walk-forward test of the draft lists the API serves, empty "
        "without it."
    )
    by_step: list[StepHit] = Field(
        description="The same test step by step over the latest season, 20 steps in draft order; "
        "empty when the export ran without it."
    )
    tests: list[TestNote] = Field(
        description="The tests behind the `test` fields of the answers, fixed order."
    )
    notes: list[Note] = Field(description="The fixed notes, fixed order.")
