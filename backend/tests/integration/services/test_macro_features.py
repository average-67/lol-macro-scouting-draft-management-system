from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any

from lol_draft.core.maps import GRIDS
from lol_draft.core.part import Part
from lol_draft.schemas.enums import FirstThing, MapKind, MapPhase, Trend
from lol_draft.schemas.enums import Side as SideCode
from lol_draft.services import economy, maps, objectives
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from support.build_db import Connect


# games of two other teams: the league beside c9
def _rest(db: BuildDb, games: int = 2, **both: Any) -> None:
    for _ in range(games):
        db.game(Side("fly", list("ABCDE"), **both), Side("dig", list("FGHIJ"), **both))


def test_objectives_first_turret_and_first_takes(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(6):
        db.game(Side("c9", list("ABCDE"), towers=["top1:600"]), Side("tl", list("FGHIJ")))
    db.game(Side("c9", list("ABCDE")), Side("tl", list("FGHIJ")), minutes=8.0)  # too short
    _rest(db, 1)
    out = objectives.build(connect(db), "c9", "2026")
    assert out is not None
    assert (out.first_turret.took.count, out.first_turret.took.total) == (6, 6)
    assert out.first_turret.clock_s == 600
    top1 = out.turrets[0]
    assert (top1.turret, top1.took.count, top1.league.count, top1.league.total) == ("top1", 6, 0, 2)
    assert out.vision.games.total == 6
    dragons = next(t for t in out.first_takes if t.first == FirstThing.dragon)
    assert (dragons.took.count, dragons.took.total) == (6, 6)  # c9 is blue in all six
    assert dragons.league is not None
    assert (dragons.league.blue.count, dragons.league.blue.total) == (1, 1)


def test_economy_trend_needs_gap_and_games(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(10):
        db.game(Side("c9", list("ABCDE"), gold_15=6000.0), Side("tl", list("FGHIJ")))
    out = economy.build(connect(db), "c9", "2026")
    assert out is not None
    assert out.gd15 is not None
    assert economy.trend_of(out.gd15.gold_at_15, out.gd15.games.count) == Trend.ahead  # 10,000 x 10
    assert [r.gold_diff_15 for r in out.roles] == [1000.0] * 5
    assert (out.gd15.ahead_in.count, out.gd15.ahead_in.total) == (10, 10)
    db2 = BuildDb()
    for _ in range(9):
        db2.game(Side("c9", list("ABCDE"), gold_15=6000.0), Side("tl", list("FGHIJ")))
    nine = economy.build(connect(db2), "c9", "2026")
    assert nine is not None
    assert nine.gd15 is not None
    assert economy.trend_of(nine.gd15.gold_at_15, nine.gd15.games.count) == Trend.even


def test_macro_line_reports_its_league_sample_count() -> None:
    out = objectives.line(
        [{"metric": 1.0}],
        [{"metric": 1.0}, {"metric": 2.0}, {"metric": 3.0}],
        "metric",
        17,
        total=1,
    )

    assert out.league_games == 3


def test_a_cell_with_one_spot_is_kept(connect: Connect) -> None:
    db = BuildDb()
    for i in range(4):
        spots = [(0.5, 0.5)] * 3 if i < 3 else [(0.1, 0.9)]
        db.game(Side("c9", list("ABCDE"), kills=spots), Side("tl", list("FGHIJ")))
    out = maps.build(connect(db), "c9", "2026", MapKind.kills)
    assert out is not None
    assert out.team.grid == GRIDS[MapKind.kills] == 5
    assert out.team.columns == ["cell", "side", "count"]
    assert sorted(r[2] for r in out.team.rows) == [1, 9]  # the lone spot stays
    assert len(out.team.u) == len(out.team.v) == len(out.team.rows)
    wards = maps.build(connect(db), "c9", "2026", MapKind.wards)
    assert wards is not None
    assert wards.team.grid == GRIDS[MapKind.wards] == 10


def test_a_mean_over_one_game_waits_for_a_second_game(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("c9", list("ABCDE"), gold_15=6000.0), Side("tl", list("FGHIJ")))
    _rest(db, 1)
    one = economy.build(connect(db), "c9", "2026")
    assert one is not None
    assert [(r.gold_diff_15, r.games) for r in one.roles] == [(None, 1)] * 5
    assert {(p.cs_per_min_15, p.league_cs_per_min_15) for p in one.players} == {(None, 8.0)}
    db.game(Side("c9", list("ABCDE"), gold_15=6000.0), Side("tl", list("FGHIJ")))
    two = economy.build(connect(db), "c9", "2026")
    assert two is not None
    assert {r.gold_diff_15 for r in two.roles} == {1000.0}
    assert {p.cs_per_min_15 for p in two.players} == {8.0}
    assert {p.league_cs_per_min_15 for p in two.players} == {8.0}


def test_sides_split_objectives_and_economy_into_the_whole(connect: Connect) -> None:
    db = BuildDb()
    for i in range(7):
        mine, theirs = Side("c9", list("ABCDE"), gold_15=6000.0), Side("tl", list("FGHIJ"))
        blue_side = i < 4
        db.game(*((mine, theirs) if blue_side else (theirs, mine)))
    conn = connect(db)
    whole_o, whole_e = objectives.build(conn, "c9", "2026"), economy.build(conn, "c9", "2026")
    assert whole_o is not None
    assert whole_e is not None
    sides = {s: Part(side=s) for s in SideCode}
    blue_o, red_o = (objectives.build(conn, "c9", "2026", p) for p in sides.values())
    blue_e, red_e = (economy.build(conn, "c9", "2026", p) for p in sides.values())
    assert blue_o is not None
    assert red_o is not None
    assert blue_e is not None
    assert red_e is not None
    assert (blue_o.vision.games.total, red_o.vision.games.total, whole_o.vision.games.total) == (
        4,
        3,
        7,
    )
    assert blue_e.gd15 is not None
    assert red_e.gd15 is not None
    assert whole_e.gd15 is not None
    assert (blue_e.gd15.games.total, red_e.gd15.games.total, whole_e.gd15.games.total) == (4, 3, 7)
    # the league and the latest event stay the window's
    assert blue_o.vision.league_vision_per_min == whole_o.vision.league_vision_per_min


def test_a_side_without_games_has_no_answer(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(3):
        db.game(Side("c9", list("ABCDE")), Side("tl", list("FGHIJ")))
    assert objectives.build(connect(db), "c9", "2026", Part(side=SideCode.red)) is None
    assert economy.build(connect(db), "c9", "2026", Part(side=SideCode.red)) is None


def test_map_phases_split_the_spots_by_game_clock(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(3):
        db.game(Side("c9", list("ABCDE"), kills=[(0.5, 0.5, 100)] * 3), Side("tl", list("FGHIJ")))
    db.game(Side("c9", list("ABCDE"), kills=[(0.5, 0.5, 2000)] * 9), Side("tl", list("FGHIJ")))
    out = maps.build_phases(connect(db), "c9", "2026", MapKind.kills)
    assert out is not None
    assert [r[1:] for r in out[None].team.rows] == [[0, 18]]
    assert [r[1:] for r in out[MapPhase.laning].team.rows] == [[0, 9]]
    assert [r[1:] for r in out[MapPhase.late].team.rows] == [[0, 9]]
    phases = {p.phase: (p.spots, p.cells_kept) for p in out[None].phases}
    assert phases == {
        MapPhase.laning: (9, 1),
        MapPhase.mid: (0, 0),
        MapPhase.late: (9, 1),
    }
    assert [(m.minute, m.spots) for m in out[None].minutes] == [(1, 9), (33, 9)]
    assert all(o.phases == out[None].phases for o in out.values())


def test_economy_serves_outer_plates_before_14_00_per_game_against_the_league(
    connect: Connect,
) -> None:
    db = BuildDb()
    for _ in range(6):
        plates = ["top1:300", "top2:300", "mid:900", "bot3:500"]  # one outer plate before 14:00
        db.game(
            Side("c9", list("ABCDE"), extra={"plates": plates}),
            Side("tl", list("FGHIJ"), extra={"plates": [*plates, "bot:700", "mid1:100"]}),
        )
    _rest(db, extra={"plates": ["bot:700", "mid1:100", "top1:300"]})
    out = economy.build(connect(db), "c9", "2026")
    assert out is not None
    assert out.outer_plates is not None
    plates = out.outer_plates
    assert (plates.plates_per_game, plates.league_plates_per_game) == (1.0, 3.0)
    assert (plates.games.count, plates.games.total) == (6, 6)


def test_first_takes_carry_the_median_clock_of_the_team_taking_it_first(connect: Connect) -> None:
    db = BuildDb()
    for i in range(3):
        db.game(
            Side("c9", list("ABCDE"), takes=[("dragon", 400 + 100 * i), ("dragon", 900)]),
            Side("tl", list("FGHIJ"), takes=[("dragon", 1000)]),
        )
    out = objectives.build(connect(db), "c9", "2026")
    assert out is not None
    dragon = next(t for t in out.first_takes if t.first == FirstThing.dragon)
    assert (dragon.took.count, dragon.took.total) == (3, 3)
    assert dragon.clock_s == 500  # the earliest of each game: 400, 500, 600
    assert dragon.league_clock_s is None  # tl never took it first
    herald = next(t for t in out.first_takes if t.first == FirstThing.herald)
    assert (herald.took.count, herald.clock_s) == (0, None)


def test_a_first_take_counts_the_games_where_someone_took_it(connect: Connect) -> None:
    db = BuildDb()
    herald = {"first_herald": True}
    db.game(Side("c9", list("ABCDE"), extra=herald), Side("tl", list("FGHIJ")))
    db.game(Side("c9", list("ABCDE")), Side("tl", list("FGHIJ"), extra=herald))
    db.game(Side("c9", list("ABCDE")), Side("tl", list("FGHIJ")))
    _rest(db, 1, extra=herald)  # both sides carry it, so the league has a rate
    _rest(db, 1)
    out = objectives.build(connect(db), "c9", "2026")
    assert out is not None
    found = next(t for t in out.first_takes if t.first == FirstThing.herald)
    assert (found.took.count, found.took.total) == (1, 2)
    assert found.league is not None
    assert (found.league.blue.total, found.league.red.total) == (1, 1)
    assert (found.league.their_blue, found.league.their_red) == (2, 0)


def test_economy_ladder_is_the_mean_gold_lead_at_each_checkpoint(connect: Connect) -> None:
    db = BuildDb()
    for i in range(3):
        mine = Side("c9", list("ABCDE"), lead={5: 100.0 * i, 10: 400.0, 15: -200.0})
        theirs = Side("tl", list("FGHIJ"), lead={5: -100.0 * i, 10: -400.0, 15: 200.0})
        db.game(mine, theirs)
    db.game(Side("tl", list("ABCDE"), lead={5: 50.0}), Side("fly", list("FGHIJ"), lead={5: -50.0}))
    out = economy.build(connect(db), "c9", "2026")
    assert out is not None
    steps = {s.minute: s for s in out.ladder}
    assert list(steps) == [5, 10, 15, 20, 25, 30]
    assert (steps[5].gold_diff, steps[5].league_gold_diff) == (100.0, 0.0)
    assert (steps[5].games.count, steps[5].games.total) == (3, 3)
    assert steps[15].gold_diff == -200.0
    assert (steps[20].gold_diff, steps[20].games.count) == (None, 0)  # no game reached it


def test_economy_carries_control_ward_buys_per_minute(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(3):
        db.game(
            Side("c9", list("ABCDE"), extra={"wards_bought": 20}),
            Side("tl", list("FGHIJ"), extra={"wards_bought": 10}),
            minutes=20.0,
        )
    _rest(db, extra={"wards_bought": 15})
    out = economy.build(connect(db), "c9", "2026")
    assert out is not None
    assert out.control_wards is not None
    wards = out.control_wards
    assert (wards.buys_per_min, wards.league_buys_per_min) == (1.0, 0.5)
    assert (wards.games.count, wards.games.total) == (3, 3)


def test_first_epic_by_nine_counts_a_herald_grubs_or_dragon_by_540_seconds(
    connect: Connect,
) -> None:
    db = BuildDb()
    db.game(Side("c9", list("ABCDE"), takes=[("herald", 540)]), Side("tl", list("FGHIJ")))
    db.game(Side("c9", list("ABCDE"), takes=[("dragon", 541)]), Side("tl", list("FGHIJ")))
    db.game(Side("c9", list("ABCDE")), Side("tl", list("FGHIJ"), takes=[("grubs", 300)]))
    db.game(Side("c9", list("ABCDE"), takes=[("baron", 100)]), Side("tl", list("FGHIJ")))
    db.game(Side("fly", list("ABCDE"), takes=[("grubs", 300)]), Side("dig", list("FGHIJ")))
    out = objectives.build(connect(db), "c9", "2026")
    assert out is not None
    early = out.first_epic_by_9
    assert (early.took.count, early.took.total) == (1, 3)  # the last game has no epic time
    assert (early.league.count, early.league.total) == (1, 2)


def test_first_clears_are_the_median_scuttle_or_grub_time_per_jungle_champion(
    connect: Connect,
) -> None:
    db = BuildDb()
    for champion, kind, t in [
        ("Vi", "scuttle", 200),
        ("Vi", "grubs", 400),
        ("Vi", "scuttle", 300),
        ("Sejuani", "scuttle", 250),
    ]:
        db.game(
            Side("c9", ["Aatrox", champion, "Ahri", "Jinx", "Nami"], takes=[(kind, t)]),
            Side("tl", list("FGHIJ")),
        )
    out = objectives.build(connect(db), "c9", "2026")
    assert out is not None
    rows = [(c.champion, c.games, c.median_s) for c in out.first_clears]
    assert rows == [("Vi", 3, 300), ("Sejuani", 1, None)]


def test_vision_before_counts_takes_with_a_ward_in_the_zone_and_skips_the_ward_gap(
    connect: Connect,
) -> None:
    db = BuildDb()
    june, july = datetime(2026, 6, 30, tzinfo=UTC), datetime(2026, 7, 1, tzinfo=UTC)
    # blue view: the dragon pit is at (0.67, 0.29); red's own view puts the baron pit there
    pit = (0.67, 0.29)
    far = (0.1, 0.1)
    db.game(
        Side(
            "c9",
            list("ABCDE"),
            takes=[("dragon", 600), ("dragon", 1200), ("baron", 1800)],
            wards=[(*pit, 530), (*far, 1130), (*pit, 1000)],
        ),
        Side("tl", list("FGHIJ")),
        when=july,
    )
    db.game(
        Side("tl", list("FGHIJ")),
        Side("c9", list("ABCDE"), takes=[("baron", 1500)], wards=[(0.28, 0.67, 1450)]),
        when=july + timedelta(days=1),
    )
    db.game(
        Side("c9", list("ABCDE"), takes=[("dragon", 600)], wards=[(*pit, 590)]),
        Side("tl", list("FGHIJ")),
        when=june,
    )
    db.game(
        Side("c9", list("ABCDE"), takes=[("dragon", 600)]),
        Side("tl", list("FGHIJ")),
        when=july + timedelta(days=2),
    )
    undated = db.games[-1]["game"]
    for row in db.teams:
        if row["game"] == undated and row["team"] == "c9":
            row["started_at"] = None
    out = objectives.build(connect(db), "c9", "2026")
    assert out is not None
    rows = {v.objective: v for v in out.vision_before}
    assert list(rows) == ["dragon", "baron", "atakhan", "grubs"]
    assert (rows["dragon"].with_ward.count, rows["dragon"].with_ward.total) == (1, 2)
    assert (rows["baron"].with_ward.count, rows["baron"].with_ward.total) == (1, 2)  # red view
    assert (rows["dragon"].games_with_data, rows["dragon"].no_data_games) == (2, 2)


# the months GRID undercounts placements (2026-01 to 2026-06) are left out of a ward map and counted
def test_a_ward_map_leaves_out_the_undercounted_months(connect: Connect) -> None:
    june, july = datetime(2026, 6, 30, 12, tzinfo=UTC), datetime(2026, 7, 1, 12, tzinfo=UTC)
    spot = {"t": 600, "x": 0.3, "y": 0.6, "player": None, "assists": []}
    db = BuildDb()
    for when in (june, june, july):
        db.game(
            Side("c9", list("ABCDE"), kills=[(0.5, 0.5)], extra={"ward_spots": [spot]}),
            Side("tl", list("FGHIJ")),
            when=when,
        )
    wards = maps.build(connect(db), "c9", "2026", MapKind.wards)
    assert wards is not None
    assert (wards.team_games, wards.no_data_games, wards.league_games, wards.no_data) == (
        1,
        2,
        2,
        False,
    )
    assert sum(r[2] for r in wards.team.rows) == 1
    # one side's counts are divided by the games of that side
    assert (wards.team_side_games.blue, wards.team_side_games.red) == (1, 0)
    assert (wards.league_side_games.blue, wards.league_side_games.red) == (1, 1)
    kills = maps.build(connect(db), "c9", "2026", MapKind.kills)
    assert kills is not None
    assert (kills.team_games, kills.no_data_games, kills.no_data) == (3, 0, False)

    only = BuildDb()
    only.game(Side("c9", list("ABCDE")), Side("tl", list("FGHIJ")), when=june)
    none = maps.build(connect(only), "c9", "2026", MapKind.wards)
    assert none is not None
    assert (none.team_games, none.no_data_games, none.no_data, none.team.rows) == (0, 1, True, [])
