import math

from lol_draft.ingest.metrics import (
    cell,
    epic,
    forward_fill,
    frame,
    gold_at,
    gold_lead,
    grouped,
    jungle_start,
    lane_of,
    late_style,
    line_at,
    setup,
    view,
)

GRID = 20


def test_cell_clamps_to_the_grid() -> None:
    assert cell(0.0, 0.0, 100) == 9900
    assert cell(0.999, 0.999, 100) == 99
    assert cell(-0.5, 1.5, 10) == 0  # outside the map: the nearest edge cell


def test_cells_follow_the_usual_map_view() -> None:
    f = frame((0.0, 0.0), (1.0, 1.0))  # own base (0, 0), enemy (1, 1)
    assert f is not None
    assert f[3] == math.sqrt(2.0)
    last = GRID * GRID - 1
    assert cell(*view(f, 0.01, 0.01), GRID) == (GRID - 1) * GRID  # own base: bottom-left
    assert cell(*view(f, 0.99, 0.99), GRID) == GRID - 1  # enemy base: top-right
    assert cell(*view(f, 0.01, 0.99), GRID) == 0  # top-lane corner: top-left
    assert cell(*view(f, 0.99, 0.01), GRID) == last  # bot-lane corner: bottom-right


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


def test_line_at_reads_between_samples_and_refuses_a_gap() -> None:
    samples = [(300, 100.0), (600, 400.0), (1200, 1000.0)]
    assert line_at(samples, 450) == 250.0
    assert line_at(samples, 600) == 400.0
    assert line_at(samples, 900) is None  # the samples around it are 600 s apart
    assert line_at(samples, 1300) is None  # the game ends before it


def test_grouped_needs_four_outside_and_one_chain() -> None:
    chain = [(5000.0, 5000.0), (6000.0, 5000.0), (7000.0, 5000.0), (8000.0, 5000.0)]
    assert grouped(chain) is True
    assert grouped([*chain[:3], (14000.0, 14000.0)]) is False
    assert grouped(chain[:3]) is None


def test_late_style_counts_groups_and_skips_base() -> None:
    base = (500.0, 500.0)
    together = [(7000.0 + 100 * i, 7000.0) for i in range(5)]
    split = [*together[:3], (3000.0, 12000.0), (500.0, 600.0)]  # one at base: only four outside
    assert late_style([together, split, together[:3]], base) == (1, 2)


def test_atakhan_counts_under_each_of_its_names() -> None:
    names = ("VoraciousAtakhan", "RuinousAtakhan", "ThornboundAtakhan")
    assert [epic(n) for n in names] == ["atakhan"] * 3
