import math

from lol_draft.ingest.metrics import (
    cell,
    forward_fill,
    frame,
    gold_at,
    gold_lead,
    jungle_start,
    lane_of,
    setup,
    view,
)

GRID = 20


def test_cell_clamps_to_the_grid() -> None:
    assert cell(0.0, 0.0, 100) == 0
    assert cell(0.999, 0.999, 100) == 9999
    assert cell(-0.5, 1.5, 10) == 90  # outside the map: the nearest edge cell


def test_cells_follow_the_usual_map_view() -> None:
    f = frame((0.0, 0.0), (1.0, 1.0))  # own base (0, 0), enemy (1, 1)
    assert f is not None
    assert f[3] == math.sqrt(2.0)
    last = GRID * GRID - 1
    assert cell(*view(f, 0.01, 0.01), GRID) == 0  # own base: bottom-left
    assert cell(*view(f, 0.99, 0.99), GRID) == last  # enemy base: top-right
    assert cell(*view(f, 0.01, 0.99), GRID) == (GRID - 1) * GRID  # top-lane corner: top-left
    assert cell(*view(f, 0.99, 0.01), GRID) == GRID - 1  # bot-lane corner: bottom-right


def test_frame_needs_two_distinct_bases() -> None:
    assert frame((1.0, 1.0), (1.0, 1.0)) is None


def test_lane_of_a_map_view_point() -> None:
    assert lane_of(0.1, 0.5) == "top"
    assert lane_of(0.5, 0.9) == "top"
    assert lane_of(0.5, 0.1) == "bot"
    assert lane_of(0.9, 0.5) == "bot"
    assert lane_of(0.5, 0.5) is None  # mid
    assert lane_of(0.1, 0.1) is None  # own base


def test_lane_setup() -> None:
    assert setup(["top", "bot", "bot", None, None]) == "standard"
    assert setup(["top", "top", "bot", None, None]) == "lane swap"
    assert setup(["top", "top", "bot", "bot", None]) == "other"
    assert setup([None] * 5) is None


def test_gold_at_15_takes_the_latest_sample_of_the_last_second() -> None:
    # several net-worth updates can share one second: the last one is the state at that time
    assert gold_at([(880, 100.0), (899, 200.0), (899, 300.0), (901, 999.0)]) == 300.0


def test_gold_at_is_missing_when_stale_or_empty() -> None:
    assert gold_at([(800, 100.0)]) is None
    assert gold_at([]) is None


def test_gold_lead_per_minute_carries_the_last_sample() -> None:
    mine = [[(30, 600.0), (90, 1000.0)], [(60, 500.0)]]
    theirs = [[(60, 700.0)]]
    assert gold_lead(mine, theirs, 2) == [400.0, 800.0]
    assert gold_lead(mine, theirs, 0) == []


def test_forward_fill_every_five_seconds() -> None:
    samples = [(3, 1.0, 1.0), (12, 2.0, 2.0)]
    assert forward_fill(samples, 0, 15) == [(1.0, 1.0), (1.0, 1.0), (2.0, 2.0)]


def test_jungle_start_from_the_sample_nearest_95_s() -> None:
    assert jungle_start([]) is None
    assert jungle_start([(60, 0.0, 9.0), (120, 0.0, 9.0)]) is None  # outside 75-115 s
    assert jungle_start([(80, 9.0, 0.0), (96, 1.0, 9.0)]) is True
    assert jungle_start([(94, 9.0, 1.0), (110, 1.0, 9.0)]) is False
