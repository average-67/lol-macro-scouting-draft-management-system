from lol_draft.core.floor import MIN_CELL, MIN_GAMES, keep_cell, keep_group


def test_floor_constants() -> None:
    assert (MIN_GAMES, MIN_CELL) == (2, 8)


def test_one_game_and_a_thin_cell_fall_under_the_floor() -> None:
    assert [keep_group(n) for n in (1, 2)] == [False, True]
    assert [keep_cell(n) for n in (7, 8)] == [False, True]
