from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.rules import ACCURACY_OF, SERVED
from lol_draft.schemas.checks.evaluation import EvalRow, Evaluation, ReplayRecord, TestNote
from lol_draft.schemas.enums import (
    AccuracyKind,
    AccuracyResult,
    AccuracyUse,
    CheckKey,
    EvalKind,
    MissReason,
    StepKind,
)
from lol_draft.services.live import accuracy


def _games(x: int, n: int) -> Share:
    return Share(count=x, total=n)


def _served_tests(skip: CheckKey | None = None) -> list[TestNote]:
    return [TestNote(key=k, evidence=e) for k, e in SERVED.items() if k != skip]


def test_accuracy_has_one_row_per_served_call() -> None:
    out = accuracy.build(Evaluation(rows=[], by_step=[], tests=_served_tests()))
    kinds = [r.kind for r in out.rows]
    assert len(kinds) == len(set(kinds))
    assert {ACCURACY_OF[k] for k in SERVED if k in ACCURACY_OF} <= set(kinds)
    uses = [r.use for r in out.rows]
    assert uses == sorted(uses, key=list(AccuracyUse).index)
    assert set(uses) == set(AccuracyUse)
    assert not any(r.better for r in out.rows if r.use != AccuracyUse.call)


def _row(
    evidence: Evidence, season: int = 2026, kind: EvalKind = EvalKind.next_game_in_list
) -> EvalRow:
    return EvalRow(
        key=CheckKey.next_game_in_list,
        kind=kind,
        season=season,
        phase=None,
        lists=None,
        shown=10,
        hit=_games(80, 100),
        league=_games(70, 100),
        gain=0.1,
        gain_low=0.0,
        gain_high=0.2,
        evidence=evidence,
    )


def test_a_call_that_did_not_hold_is_shown_with_its_own_result() -> None:
    note = TestNote(
        key=CheckKey.next_game_in_list,
        evidence=Evidence.history,
        hit=_games(70, 100),
        league=_games(80, 100),
    )
    tests = [note, *(t for t in _served_tests() if t.key != note.key)]
    found = Evaluation(rows=[], by_step=[], tests=tests)
    row = next(r for r in accuracy.build(found).rows if r.kind == AccuracyKind.next_game_in_list)
    assert (row.ours, row.guess) == (note.hit, note.league)
    assert (row.better, row.result, row.use) == (
        False,
        AccuracyResult.record_only,
        AccuracyUse.call,
    )
    assert accuracy.differences(found) == [
        "next_game_in_list is history in the evaluation, repeats served"
    ]


def test_accuracy_is_empty_without_an_evaluation_or_one_of_its_tests() -> None:
    stale = Evaluation(rows=[], by_step=[], tests=_served_tests(skip=CheckKey.lane_flag))
    assert accuracy.build(stale).rows == accuracy.build(None).rows == []
    assert accuracy.differences(stale) == [
        "lane_flag is not tested in the evaluation, repeats served"
    ]


def test_the_team_list_test_follows_the_rows() -> None:
    held = _row(Evidence.repeats).model_copy(update={"team_gain": 0.1, "team_gain_low": 0.05})
    tests = _served_tests()
    assert not accuracy.differences(Evaluation(rows=[held], by_step=[], tests=tests))
    weak = held.model_copy(update={"team_gain_low": -0.01})
    assert accuracy.differences(Evaluation(rows=[weak], by_step=[], tests=tests)) == [
        "draft_team_list is history in the evaluation, repeats served"
    ]


def test_a_row_carries_both_counts_even_with_different_totals_else_its_sample() -> None:
    own = [
        TestNote(key=CheckKey.macro_gd15, evidence=Evidence.repeats, games=458, strong_teams=True),
        TestNote(
            key=CheckKey.fresh_picks,
            evidence=Evidence.repeats,
            hit=_games(3, 20),
            league=_games(3, 30),
        ),
        TestNote(key=CheckKey.match_history, evidence=Evidence.history, hit=_games(9, 9)),
    ]
    tests = [*own, *(t for t in _served_tests() if t.key not in {n.key for n in own})]
    rows = {r.kind: r for r in accuracy.build(Evaluation(rows=[], by_step=[], tests=tests)).rows}
    gd = rows[AccuracyKind.gd15]
    assert (gd.ours, gd.sample, gd.sample_unit, gd.strong_teams) == (None, 458, "games", True)
    fresh = rows[AccuracyKind.fresh_picks]
    assert (fresh.ours, fresh.guess) == (_games(3, 20), _games(3, 30))
    check = rows[AccuracyKind.match_history]
    assert (check.ours, check.guess, check.use) == (_games(9, 9), None, AccuracyUse.check)


def _step(season: int, *, hit: bool | None, miss: MissReason | None = None) -> ReplayRecord:
    return ReplayRecord(
        series=1,
        number=1,
        team="t",
        season=season,
        seq=1,
        kind=StepKind.ban,
        phase=1,
        champion="Ahri",
        shown=[],
        hit=hit,
        miss=miss,
    )


def test_the_steps_of_the_latest_season_are_split_by_why_they_were_missed() -> None:
    replay = [
        _step(2025, hit=True),
        _step(2026, hit=True),
        _step(2026, hit=False, miss=MissReason.close),
        _step(2026, hit=False, miss=MissReason.close),
        _step(2026, hit=None),
    ]
    found = accuracy.step_outcomes(Evaluation(rows=[], by_step=[], tests=[], replay=replay))
    assert [(x.miss, x.steps.count, x.steps.total) for x in found] == [
        (None, 1, 3),
        (MissReason.close, 2, 3),
    ]
