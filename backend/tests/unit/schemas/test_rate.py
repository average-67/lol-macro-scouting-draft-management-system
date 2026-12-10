from lol_draft.core.evidence import Rate
from lol_draft.schemas.enums import Unit


def test_rate_fields() -> None:
    fields = set(Rate(x=3, n=10, unit=Unit.games).model_dump())
    assert fields == {"x", "n", "unit", "hidden", "low", "high", "thin"}


def test_rate_thin_and_empty() -> None:
    empty = Rate(x=0, n=0, unit=Unit.games)
    assert (empty.low, empty.high) == (None, None)
    assert Rate(x=1, n=7, unit=Unit.games).thin
    assert not Rate(x=1, n=8, unit=Unit.games).thin


def test_unit_keeps_its_json_value() -> None:
    assert Rate(x=1, n=2, unit=Unit.team_games).model_dump(mode="json")["unit"] == "team-games"


def test_game_sample_metadata_is_not_serialized() -> None:
    rate = Rate(x=2, n=2, unit=Unit.team_games).with_game_samples(1)

    assert rate.game_samples == 1
    assert "game_samples" not in rate.model_dump()


def test_rate_is_not_hidden_by_default() -> None:
    assert not Rate(x=0, n=0, unit=Unit.games).hidden
