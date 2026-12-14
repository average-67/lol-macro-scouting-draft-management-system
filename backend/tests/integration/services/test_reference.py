import pytest

from lol_draft.core.evidence import Evidence, Rate
from lol_draft.core.rules import SERVED
from lol_draft.schemas.enums import CheckKey, EvalKind, NoteCode, Unit
from lol_draft.schemas.reference import EvalRow, Evaluation, TestNote
from lol_draft.services import reference


def _games(x: int, n: int) -> Rate:
    return Rate(x=x, n=n, unit=Unit.games)


def _served_tests(skip: CheckKey | None = None) -> list[TestNote]:
    return [TestNote(key=k, evidence=e) for k, e in SERVED.items() if k != skip]


def test_reference_holds_every_test_and_note() -> None:
    out = reference.build(Evaluation(rows=[], by_step=[], tests=_served_tests()))
    assert [n.code for n in out.notes] == list(NoteCode)
    assert sorted(t.key for t in out.tests) == sorted(CheckKey)
    assert out.evaluation == []
    assert out.by_step == []


def _row(evidence: Evidence, season: int = 2026) -> EvalRow:
    return EvalRow(
        key=CheckKey.next_game,
        kind=EvalKind.next_game_in_list,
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


def test_a_latest_season_that_does_not_repeat_refuses_the_served_evidence() -> None:
    reference.served_lists(
        CheckKey.next_game, Evaluation(rows=[_row(Evidence.repeats)], by_step=[])
    )
    # an earlier season may differ: only the latest season is served
    rows = [_row(Evidence.history, 2025), _row(Evidence.repeats)]
    reference.served_lists(CheckKey.next_game, Evaluation(rows=rows, by_step=[]))
    with pytest.raises(ValueError, match="next_game is history"):
        reference.served_lists(
            CheckKey.next_game, Evaluation(rows=[_row(Evidence.history)], by_step=[])
        )


def test_a_served_test_missing_from_the_evaluation_fails() -> None:
    stale = Evaluation(rows=[], by_step=[], tests=_served_tests(skip=CheckKey.lane_flag))
    with pytest.raises(ValueError, match="lane_flag"):
        reference.build(stale)


def test_the_team_list_test_follows_the_rows() -> None:
    held = _row(Evidence.repeats).model_copy(update={"team_gain": 0.1, "team_gain_low": 0.05})
    assert reference.team_test(Evaluation(rows=[held], by_step=[])).evidence == Evidence.repeats
    weak = held.model_copy(update={"team_gain_low": -0.01})
    with pytest.raises(ValueError, match="draft_team_list"):
        reference.team_test(Evaluation(rows=[weak], by_step=[]))
