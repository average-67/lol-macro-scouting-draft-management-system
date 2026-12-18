from lol_draft.dao.catalog import initials


def test_initials_take_the_first_letters_or_the_first_three() -> None:
    assert initials("Example Esports Club Team") == "EEC"
    assert initials("Example") == "EXA"
