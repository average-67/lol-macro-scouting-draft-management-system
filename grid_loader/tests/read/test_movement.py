import pytest

from grid_loader.read.feed.map_view import FOUNTAINS, fountain, frame
from grid_loader.read.feed.movement import Track


def _track(*readings: tuple[int, tuple[float, float]]) -> Track:
    track = Track()
    for t, at in readings:
        track.place(t, at)
    return track


def test_a_place_between_two_readings_is_on_the_line() -> None:
    track = _track((0, (0, 0)), (10, (1000, 500)))
    assert track.at(5) == (500, 250)


def test_a_jump_is_not_a_line() -> None:
    track = _track((0, (0, 0)), (10, (14000, 14000)))
    assert track.at(4) == (0, 0)
    assert track.at(6) == (14000, 14000)


def test_a_place_is_not_known_long_after_a_reading_or_while_dead() -> None:
    track = _track((0, (0, 0)), (40, (100, 100)))
    assert track.at(20) is None
    track.alive(38, is_alive=False)
    assert track.at(40) is None


def test_a_minute_ends_with_the_last_known_place() -> None:
    track = _track(*((t, (t, t)) for t in range(0, 31, 5)))
    assert len(track.minute(0, 900)) == 8


@pytest.mark.parametrize("side", ["blue", "red"])
def test_both_teams_see_their_own_base_at_the_start(side: str) -> None:
    other = "red" if side == "blue" else "blue"
    view = frame(FOUNTAINS[side], FOUNTAINS[other])
    assert view.view(FOUNTAINS[side]) == (0, 0)
    assert view.view(FOUNTAINS[other]) == pytest.approx((1, 1))
    x, y = view.view((1500, 13500))
    assert y > x


def test_a_feed_that_starts_late_gets_the_usual_fountain() -> None:
    assert fountain("blue", []) == FOUNTAINS["blue"]
    assert fountain("blue", [(7000.0, 7000.0)]) == FOUNTAINS["blue"]
    assert fountain("blue", [(500.0, 400.0)]) == (500.0, 400.0)
