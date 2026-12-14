from lol_draft.core.floor import MIN_CELL, MIN_GAMES, keep_cell, keep_group, without_remainder


def test_floor_constants() -> None:
    assert (MIN_GAMES, MIN_CELL) == (2, 8)


def test_one_game_and_a_thin_cell_fall_under_the_floor() -> None:
    assert [keep_group(n) for n in (1, 2)] == [False, True]
    assert [keep_cell(n) for n in (7, 8)] == [False, True]


def test_the_smallest_part_goes_when_the_rest_would_be_one_game() -> None:
    assert without_remainder({1: 3, 2: 4}, 8) == {2: 4}  # 8 - 7 = 1: the 3 goes
    assert without_remainder({1: 3, 2: 4}, 9) == {1: 3, 2: 4}
    assert without_remainder({1: 3, 2: 3}, 7, order=lambda k: -k) == {1: 3}  # a tie by `order`
    assert without_remainder({}, 1) == {}
