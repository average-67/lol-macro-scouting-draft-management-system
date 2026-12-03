from lol_draft.engine.evidence import Rate, habit_line, is_habit, shrink, wilson


def test_rate_label() -> None:
    assert Rate(x=9, n=14, unit="games").label == "9/14 games"


def test_rate_zero_n_has_no_share() -> None:
    assert Rate(x=0, n=0, unit="games").share is None


def test_wilson_70pct_at_10() -> None:
    lo, hi = wilson(7, 10)
    assert round(lo, 2) == 0.40
    assert round(hi, 2) == 0.89


def test_is_habit() -> None:
    assert is_habit(5, 5)
    assert not is_habit(4, 4)
    assert not is_habit(5, 9)


def test_shrink() -> None:
    assert shrink(10, 20, 0.5, 20) == 0.5


def test_habit_line_below_lift_gate_is_meta() -> None:
    line = habit_line(
        "they ban Orianna", Rate(x=9, n=10, unit="games"), Rate(x=80, n=100, unit="games")
    )
    assert line.kind == "meta"
    assert line.text.endswith("the league does this too (80%)")


def test_habit_line_above_gate_is_habit() -> None:
    line = habit_line("t", Rate(x=9, n=10, unit="games"), Rate(x=50, n=100, unit="games"))
    assert line.kind == "habit"
    assert line.lift == 0.4


def test_habit_line_without_habit_is_description() -> None:
    line = habit_line("t", Rate(x=2, n=3, unit="games"), Rate(x=10, n=100, unit="games"))
    assert line.kind == "description"
