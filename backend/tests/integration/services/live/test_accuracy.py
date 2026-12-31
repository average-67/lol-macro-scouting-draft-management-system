import pytest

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
        key=CheckKey.next_game,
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


def test_list_tests_become_rows_of_the_latest_season_with_the_leagues_guess() -> None:
    rows = [_row(Evidence.history, 2025), _row(Evidence.repeats)]
    out = accuracy.build(Evaluation(rows=rows, by_step=[], tests=_served_tests()))
    row = next(r for r in out.rows if r.kind == AccuracyKind.next_game_in_list)
    assert row.ours == Share(count=80, total=100)
    assert row.guess == Share(count=70, total=100)
    assert row.better
    assert row.result == AccuracyResult.holds_up


def test_a_latest_season_that_does_not_repeat_refuses_the_served_evidence() -> None:
    accuracy.served_lists(CheckKey.next_game, Evaluation(rows=[_row(Evidence.repeats)], by_step=[]))
    rows = [_row(Evidence.history, 2025), _row(Evidence.repeats)]
    accuracy.served_lists(CheckKey.next_game, Evaluation(rows=rows, by_step=[]))
    with pytest.raises(ValueError, match="next_game is history"):
        accuracy.served_lists(
            CheckKey.next_game, Evaluation(rows=[_row(Evidence.history)], by_step=[])
        )


def test_a_served_test_missing_from_the_evaluation_fails() -> None:
    stale = Evaluation(rows=[], by_step=[], tests=_served_tests(skip=CheckKey.lane_flag))
    with pytest.raises(ValueError, match="lane_flag"):
        accuracy.build(stale)


def test_the_team_list_test_follows_the_rows() -> None:
    held = _row(Evidence.repeats).model_copy(update={"team_gain": 0.1, "team_gain_low": 0.05})
    accuracy.check_team_list(Evaluation(rows=[held], by_step=[]))
    weak = held.model_copy(update={"team_gain_low": -0.01})
    with pytest.raises(ValueError, match="draft_team_list"):
        accuracy.check_team_list(Evaluation(rows=[weak], by_step=[]))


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
