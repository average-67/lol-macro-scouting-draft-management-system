from lol_draft.schemas.checks.evaluation import EvalBase, EvalRow, TestNote

SHARED = ["kind", "hit", "league", "gain", "gain_low", "gain_high", "evidence"]


def test_the_test_rows_share_one_base_with_the_valorant_app() -> None:
    assert list(EvalBase.model_fields) == SHARED
    assert set(SHARED) <= set(EvalRow.model_fields)


def test_a_test_note_is_typed_without_bags() -> None:
    fields = TestNote.model_fields
    assert {"values", "rates"}.isdisjoint(fields)
    assert {
        "key",
        "evidence",
        "statistic",
        "value",
        "low",
        "high",
        "baseline",
        "hit",
        "league",
    } <= set(fields)
