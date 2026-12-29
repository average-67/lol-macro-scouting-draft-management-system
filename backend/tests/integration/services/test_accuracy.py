import json

import pytest

from lol_draft.core.evidence import Evidence, Share
from lol_draft.core.rules import ACCURACY_OF, SERVED, SERVED_WITH_OPEN_ACCESS
from lol_draft.dao.build_reads.sources import Sources
from lol_draft.schemas.enums import (
    AccuracyKind,
    AccuracyResult,
    CheckKey,
    EvalKind,
    MissReason,
    StepKind,
)
from lol_draft.schemas.evaluation import EvalRow, Evaluation, ReplayRecord, TestNote
from lol_draft.services import accuracy


def _games(x: int, n: int) -> Share:
    return Share(count=x, total=n)


def _served_tests(skip: CheckKey | None = None) -> list[TestNote]:
    return [TestNote(key=k, evidence=e) for k, e in SERVED.items() if k != skip]


def test_accuracy_has_a_row_per_served_call_and_the_snapshot_rows() -> None:
    out = accuracy.build(Evaluation(rows=[], by_step=[], tests=_served_tests()))
    kinds = [r.kind for r in out.rows]
    assert len(kinds) == len(set(kinds))
    assert {ACCURACY_OF[k] for k in SERVED if k in ACCURACY_OF} <= set(kinds)
    assert {r["kind"] for r in json.loads(accuracy.SNAPSHOT.read_text())} <= set(kinds)
    assert out.history_only


def test_the_snapshot_rows_have_a_result_and_equal_totals() -> None:
    rows = json.loads(accuracy.SNAPSHOT.read_text())
    assert rows
    for r in rows:
        assert r["result"] in set(AccuracyResult)
        assert AccuracyKind(r["kind"])
        assert (r["ours"] is None) == (r["guess"] is None)
        if r["ours"]:
            assert r["ours"]["total"] == r["guess"]["total"], r["kind"]
            assert r["ours"]["count"] <= r["ours"]["total"]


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
    # an earlier season may differ: only the latest season is served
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


def test_the_expected_evidence_follows_the_sources() -> None:
    grid = Evaluation(rows=[], by_step=[], tests=_served_tests())
    both = Evaluation(
        rows=[],
        by_step=[],
        tests=[TestNote(key=k, evidence=e) for k, e in SERVED_WITH_OPEN_ACCESS.items()],
    )
    try:
        accuracy.build(grid)
        with pytest.raises(ValueError, match="proven_bans is repeats"):
            accuracy.build(both)
        Sources.use(("grid", "open_access"))
        accuracy.build(both)
        with pytest.raises(ValueError, match="proven_bans is history"):
            accuracy.build(grid)
    finally:
        Sources.use(("grid",))


def test_the_team_list_test_follows_the_rows() -> None:
    held = _row(Evidence.repeats).model_copy(update={"team_gain": 0.1, "team_gain_low": 0.05})
    accuracy.check_team_list(Evaluation(rows=[held], by_step=[]))
    weak = held.model_copy(update={"team_gain_low": -0.01})
    with pytest.raises(ValueError, match="draft_team_list"):
        accuracy.check_team_list(Evaluation(rows=[weak], by_step=[]))


def test_every_held_up_research_call_has_its_snapshot_row() -> None:
    held = {
        r["kind"] for r in json.loads(accuracy.SNAPSHOT.read_text()) if r["result"] == "holds_up"
    }
    assert {"pick_reply", "ban_shield", "replay_next_action"} <= held


def test_a_rate_test_row_carries_how_many_it_scored() -> None:
    tests = [
        TestNote(key=CheckKey.macro_gd15, evidence=Evidence.repeats, games=458),
        TestNote(key=CheckKey.trait_xp_diff_15, evidence=Evidence.repeats, pairs=171),
        TestNote(key=CheckKey.lane_flag, evidence=Evidence.repeats, hit=_games(142, 213)),
        *(
            t
            for t in _served_tests()
            if t.key not in {CheckKey.macro_gd15, CheckKey.trait_xp_diff_15, CheckKey.lane_flag}
        ),
    ]
    rows = {r.kind: r for r in accuracy.build(Evaluation(rows=[], by_step=[], tests=tests)).rows}
    want = {
        AccuracyKind.gd15: (458, "games"),
        AccuracyKind.trait_xp_diff_15: (171, "pairs"),
        AccuracyKind.lane_flag: (213, "tries"),
    }
    assert {k: (rows[k].sample, rows[k].sample_unit) for k in want} == want
    assert all(rows[k].ours is None for k in want)  # a counted row keeps its own count


def _step(season: int, *, hit: bool | None, miss: MissReason | None = None) -> ReplayRecord:
    return ReplayRecord(
        series="s",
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
