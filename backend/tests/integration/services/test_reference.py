from typing import TYPE_CHECKING

import pytest

from lol_draft.core.evidence import Evidence, Rate
from lol_draft.core.rules import SERVED
from lol_draft.schemas.enums import CheckKey, EvalKind, NoteCode, Unit
from lol_draft.schemas.reference import EvalRow, Evaluation, TestNote
from lol_draft.services import reference
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from support.build_db import Connect

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def _games(x: int, n: int) -> Rate:
    return Rate(x=x, n=n, unit=Unit.games)


# repeats iff the Wilson low of record plus draft is above the Wilson high of the record alone
def test_reference_gate_evidence_rule() -> None:
    record, clear, overlapping = _games(50, 100), _games(80, 100), _games(58, 100)
    assert (record.high, clear.low, overlapping.low) == (0.596, 0.711, 0.482)
    assert reference.evidence_of(record, clear) == Evidence.repeats
    assert reference.evidence_of(record, overlapping) == Evidence.history
    assert reference.evidence_of(record, None) == Evidence.untested
    assert reference.evidence_of(_games(0, 0), clear) == Evidence.history


def test_gate_rows_by_season(connect: Connect) -> None:
    db = BuildDb()
    for season in (2025, 2026):
        for i in range(12):
            db.game(Side("a", A5), Side("b", B5), winner="blue" if i % 3 else "red", season=season)
            db.game(Side("c", B5), Side("b", A5), season=season)
    rows = {r.season: r for r in reference.win_gate(connect(db))}
    assert (rows[2025].evidence, rows[2025].key, rows[2025].kind) == (
        Evidence.untested,
        CheckKey.win_gate,
        EvalKind.win_gate,
    )  # no earlier season to fit on
    assert rows[2025].hit.n == 0
    assert rows[2025].gain is None
    assert rows[2025].league
    assert rows[2025].league.n > 0
    assert rows[2026].evidence != Evidence.untested
    assert rows[2026].league
    assert rows[2026].hit.n == rows[2026].league.n


def _served_tests(skip: CheckKey | None = None) -> list[TestNote]:
    return [TestNote(key=k, evidence=e) for k, e in SERVED.items() if k != skip]


def test_reference_holds_every_test_and_note(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("a", A5), Side("b", B5))
    out = reference.build(connect(db), Evaluation(rows=[], by_step=[], tests=_served_tests()))
    assert [n.code for n in out.notes] == list(NoteCode)
    assert out.tests[0].key == CheckKey.win_gate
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


def test_a_served_test_missing_from_the_evaluation_fails(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("a", A5), Side("b", B5))
    stale = Evaluation(rows=[], by_step=[], tests=_served_tests(skip=CheckKey.lane_flag))
    with pytest.raises(ValueError, match="lane_flag"):
        reference.build(connect(db), stale)


def test_the_team_list_test_follows_the_rows() -> None:
    held = _row(Evidence.repeats).model_copy(update={"team_gain": 0.1, "team_gain_low": 0.05})
    assert reference.team_test(Evaluation(rows=[held], by_step=[])).evidence == Evidence.repeats
    weak = held.model_copy(update={"team_gain_low": -0.01})
    with pytest.raises(ValueError, match="draft_team_list"):
        reference.team_test(Evaluation(rows=[weak], by_step=[]))
