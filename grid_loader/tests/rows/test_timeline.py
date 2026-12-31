import pytest

from grid_loader.read.feed.events import Sample
from grid_loader.rows.timeline import _line_at, _newest_at


def test_gold_is_the_newest_reading_of_the_last_minute() -> None:
    samples = [Sample(50, 500), Sample(58, 520), Sample(70, 600)]
    assert _newest_at(samples, 60) == 520
    assert _newest_at(samples, 130) == 600
    assert _newest_at(samples, 131) is None
    assert _newest_at([], 60) is None


def test_after_the_clock_went_back_the_last_reading_counts() -> None:
    samples = [Sample(58, 520), Sample(70, 600), Sample(55, 500), Sample(60, 510)]
    assert _newest_at(samples, 60) == 510


def test_creeps_and_xp_are_on_the_line_between_two_readings() -> None:
    samples = [(120, 10), (240, 30)]
    assert _line_at(samples, 60) == pytest.approx(5)
    assert _line_at(samples, 180) == pytest.approx(20)
    assert _line_at(samples, 120) == 10
    assert _line_at(samples, 300) is None
    assert _line_at([(1000, 90)], 60) is None
