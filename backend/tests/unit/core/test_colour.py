import pytest

from lol_draft.core.colour import DARK, LIGHT, ink_on


@pytest.mark.parametrize(
    ("colour", "ink"),
    [("#000000", LIGHT), ("#ffffff", DARK), ("#1a59a6", LIGHT), ("#f0b010", DARK)],
)
def test_the_ink_can_be_read_on_the_colour(colour: str, ink: str) -> None:
    assert ink_on(colour) == ink
