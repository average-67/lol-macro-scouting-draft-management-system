from lol_draft.ingest import timeline
from lol_draft.ingest.rows import Take


def test_checkpoints_stop_at_the_games_length() -> None:
    worth = [(t, float(t)) for t in range(0, 1100, 30)]
    found = timeline.checkpoints(1020, worth, worth, worth)
    assert [c.minute for c in found] == [5, 10, 15]
    assert (found[0].net_worth, found[0].xp, found[0].cs) == (300.0, 300.0, 300.0)
    assert timeline.checkpoints(None, worth, worth, worth) == []
    assert [c.minute for c in timeline.checkpoints(1800, worth, worth, worth)][-1] == 30


def test_a_checkpoint_without_a_near_sample_is_empty_not_missing() -> None:
    found = timeline.checkpoints(1800, [(0, 0.0), (300, 5.0)], [(300, 1.0)], [])
    assert (found[1].net_worth, found[1].xp, found[1].cs) == (None, None, None)


def test_takes_name_the_kind_and_credit_the_player() -> None:
    found = timeline.takes(
        [
            (300, "RiftScuttlerTop", "t1", "p1"),
            (600, "OceanDrake", "t1", "p2"),
            (700, "ElderDragon", "t2", "p3"),
            (800, "Dragon", "t1", "p2"),
        ],
        [
            (900, "t2", "blue-turret-mid-2"),
            (901, "t2", "blue-turret-mid-2"),
            (950, "t1", "red-nexus"),
        ],
        {"blue-turret-mid-2": "p4"},
        [(400, "t1", "bot"), (400, "t1", "bot")],
        [(400, "t1", "bot", "p5")],
    )
    assert found == [
        Take(300, "scuttle", "top", "t1", "p1", None),
        Take(400, "plate", None, "t1", "p5", "bot"),
        Take(400, "plate", None, "t1", None, "bot"),
        Take(600, "dragon", "ocean", "t1", "p2", None),
        Take(700, "dragon", "elder", "t2", "p3", None),
        Take(900, "tower", "2", "t2", "p4", "mid"),
    ]


def test_wards_are_placed_or_bought() -> None:
    frame = ((0.0, 0.0), (1.0, 0.0), (0.0, 1.0), 10.0)
    found = timeline.wards(
        [("w", "t1", (5.0, 0.0), 200, "p1"), ("other", "t1", None, 210, "p1")],
        [("w", "t1", 100, "p1"), ("other", "t1", 100, "p1")],
        {"w"},
        {"t1": frame},
    )
    assert [(w.t, w.kind) for w in found] == [(100, "bought"), (200, "placed")]
    assert found[1].at is not None


def test_level_ups_in_order_of_time() -> None:
    found = timeline.level_ups({"p1": {3: 200, 2: 100}, "p2": {2: 90}})
    assert [(u.player, u.level) for u in found] == [("p2", 2), ("p1", 2), ("p1", 3)]
