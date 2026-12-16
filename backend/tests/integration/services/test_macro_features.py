from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence
from lol_draft.core.maps import GRIDS
from lol_draft.core.part import Part
from lol_draft.core.rules import SERVED
from lol_draft.schemas.enums import CheckKey, FirstThing, MapKind, MapPhase, SideVerdict, Trend
from lol_draft.schemas.enums import Side as SideCode
from lol_draft.services import economy, maps, objectives
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from support.build_db import Connect


def test_objectives_first_turret_and_league_firsts(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(6):
        db.game(Side("c9", list("ABCDE"), towers=["top1:600"]), Side("tl", list("FGHIJ")))
    db.game(Side("c9", list("ABCDE")), Side("tl", list("FGHIJ")), minutes=8.0)  # too short
    out = objectives.build(connect(db), "c9", "2026")
    assert out is not None
    assert (out.first_turret.took.x, out.first_turret.took.n) == (6, 6)
    assert out.first_turret.clock == 600
    top1 = out.turrets[0]
    assert (top1.turret, top1.took.x, top1.league.x, top1.league.n) == ("top1", 6, 0, 6)
    dragon = next(f for f in out.firsts if f.first == FirstThing.dragon)
    assert (dragon.rate.x, dragon.rate.n) == (6, 6)
    assert out.blue_wins.verdict == SideVerdict.blue  # 6/6 series
    assert out.vision.games.n == 6
    wards = out.control_wards
    assert (wards.placed.x, wards.placed.n, wards.placed.unit) == (6, 24, "wards")  # 1 of 4, x6
    assert (wards.evidence, wards.test) == ("history", "macro_control_wards")
    dragons = next(t for t in out.first_takes if t.first == FirstThing.dragon)
    assert (dragons.took.x, dragons.took.n) == (6, 6)  # c9 is blue in all six
    assert dragons.league is None  # the other team never played blue: no baseline


def test_economy_trend_needs_gap_and_games(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(10):
        db.game(Side("c9", list("ABCDE"), gold_15=6000.0), Side("tl", list("FGHIJ")))
    out = economy.build(connect(db), "c9", "2026")
    assert out is not None
    assert out.gd15 is not None
    assert out.gold is not None
    assert out.gd15.trend == Trend.ahead  # 10,000 a game, 10 games
    assert [r.gd15 for r in out.roles] == [1000.0] * 5
    assert out.gold.ahead.at_15.x == 10
    db2 = BuildDb()
    for _ in range(9):
        db2.game(Side("c9", list("ABCDE"), gold_15=6000.0), Side("tl", list("FGHIJ")))
    nine = economy.build(connect(db2), "c9", "2026")
    assert nine is not None
    assert nine.gd15 is not None
    assert nine.gd15.trend == Trend.even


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
    assert out.evidence == Evidence.history
    wards = maps.build(connect(db), "c9", "2026", MapKind.wards)
    assert wards is not None
    assert wards.evidence == Evidence.estimated
    assert wards.team.grid == GRIDS[MapKind.wards] == 10


def test_a_mean_over_one_game_waits_for_a_second_game(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("c9", list("ABCDE"), gold_15=6000.0), Side("tl", list("FGHIJ")))
    one = economy.build(connect(db), "c9", "2026")
    assert one is not None
    assert [(r.gd15, r.games) for r in one.roles] == [(None, 1)] * 5
    assert {(p.cs_min, p.league.cs_min) for p in one.players} == {(None, None)}  # league: 1 row
    db.game(Side("c9", list("ABCDE"), gold_15=6000.0), Side("tl", list("FGHIJ")))
    two = economy.build(connect(db), "c9", "2026")
    assert two is not None
    assert {r.gd15 for r in two.roles} == {1000.0}
    assert {p.cs_min for p in two.players} == {8.0}
    assert {p.league.cs_min for p in two.players} == {8.0}


def test_economy_counts_the_wins_from_a_2000_gold_lead_at_15(connect: Connect) -> None:
    db = BuildDb()
    lead = {"gold_lead": [2500.0] * 20}
    for winner in ("blue", "blue", "blue", "red"):
        db.game(Side("c9", list("ABCDE"), extra=lead), Side("tl", list("FGHIJ")), winner=winner)
    db.game(Side("c9", list("ABCDE")), Side("tl", list("FGHIJ")))  # +100: not ahead enough
    out = economy.build(connect(db), "c9", "2026")
    assert out is not None
    assert out.closes_when_ahead is not None
    assert (out.closes_when_ahead.x, out.closes_when_ahead.n) == (3, 4)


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
    assert (blue_o.vision.games.n, red_o.vision.games.n, whole_o.vision.games.n) == (4, 3, 7)
    assert blue_e.gd15 is not None
    assert red_e.gd15 is not None
    assert whole_e.gd15 is not None
    assert (blue_e.gd15.games.n, red_e.gd15.games.n, whole_e.gd15.games.n) == (4, 3, 7)
    # the league and the latest event stay the window's
    assert (blue_o.competition, blue_o.season) == (whole_o.competition, whole_o.season)
    assert blue_o.vision.league_games == whole_o.vision.league_games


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
    out = economy.build(connect(db), "c9", "2026")
    assert out is not None
    assert out.outer_plates is not None
    assert out.outer_plates.test == CheckKey.macro_outer_plates
    assert out.outer_plates.evidence == SERVED[CheckKey.macro_outer_plates]
    line = out.outer_plates.line
    assert (line.team, line.league, line.games.x, line.games.n) == (1.0, 3.0, 6, 6)


def test_the_late_game_style_counts_snapshots_against_the_league(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(3):
        db.game(
            Side("c9", list("ABCDE"), extra={"late_grouped": 30, "late_snapshots": 50}),
            Side("tl", list("FGHIJ"), extra={"late_grouped": 10, "late_snapshots": 40}),
        )
    out = objectives.build(connect(db), "c9", "2026")
    assert out is not None
    style = out.late_game
    assert style is not None
    assert (style.grouped.x, style.grouped.n, style.grouped.unit) == (90, 150, "snapshots")
    assert (style.league.x, style.league.n) == (30, 120)
    assert (style.games, style.evidence, style.test) == (3, Evidence.history, None)
    bare = BuildDb()
    bare.game(Side("c9", list("ABCDE")), Side("tl", list("FGHIJ")))
    one = objectives.build(connect(bare), "c9", "2026")
    assert one is not None
    assert one.late_game is None
