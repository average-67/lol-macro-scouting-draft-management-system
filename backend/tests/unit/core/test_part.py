import pytest

from lol_draft.core.part import GAME_NUMBERS, SIDE_PARTS, WHOLE, Part, slice_of, slice_params
from lol_draft.dao.answers import AnswerKey
from lol_draft.schemas.enums import MapPhase


def test_whole_names_no_cut() -> None:
    assert slice_of(WHOLE) == ""
    assert slice_params("") == {}


@pytest.mark.parametrize("k", GAME_NUMBERS)
def test_a_game_part_round_trips(k: int) -> None:
    assert slice_params(slice_of(Part(game_number=k))) == {"game_number": k}


@pytest.mark.parametrize("part", SIDE_PARTS)
def test_a_side_part_round_trips(part: Part) -> None:
    assert slice_params(slice_of(part)) == {"side": part.side}


@pytest.mark.parametrize("phase", MapPhase)
def test_a_phase_round_trips_and_wins_over_the_part(phase: MapPhase) -> None:
    assert slice_params(slice_of(Part(game_number=2), phase)) == {"phase": phase}


@pytest.mark.parametrize("bad", ["game:x", "game:", "bogus:1", "side", "phase:"])
def test_a_malformed_slice_is_a_value_error_naming_it(bad: str) -> None:
    with pytest.raises(ValueError, match="not a slice") as raised:
        slice_params(bad)
    assert repr(bad) in str(raised.value)


# the exporter (export/exporter.py) and the routes both build keys with AnswerKey.of
@pytest.mark.parametrize(
    "cut",
    [
        {},
        {"part": Part(game_number=2)},
        {"part": SIDE_PARTS[0]},
        {"phase": MapPhase.late},
        {"opponent": "b"},
    ],
)
def test_the_writer_and_the_reader_build_one_key(cut: dict) -> None:
    written = AnswerKey.of("a", "w", **cut)
    assert written == AnswerKey(
        "a", "w", cut.get("opponent", ""), slice_of(cut.get("part", WHOLE), cut.get("phase"))
    )
