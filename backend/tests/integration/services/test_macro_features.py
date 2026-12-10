from typing import TYPE_CHECKING

from lol_draft.core.floor import GRID
from lol_draft.schemas.enums import FirstThing, MapKind, SideVerdict, Trend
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
    assert (top1.turret, top1.took.x, top1.league.x, top1.league.n) == ("top1", 6, 6, 12)
    dragon = next(f for f in out.firsts if f.first == FirstThing.dragon)
    assert (dragon.rate.x, dragon.rate.n) == (6, 6)
    assert out.blue_wins.verdict == SideVerdict.blue  # 6/6 series
    assert out.vision.games.n == 6
    dragons = next(t for t in out.first_takes if t.first == FirstThing.dragon)
    assert (dragons.took.x, dragons.took.n) == (6, 6)  # c9 is blue in all six
    sides = dragons.league_for_sides
    assert sides is not None
    assert (sides.blue.x, sides.blue.n, sides.red.x, sides.share) == (6, 6, 0, 1.0)


def test_economy_trend_needs_gap_and_games(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(10):
        db.game(Side("c9", list("ABCDE"), gold_15=6000.0), Side("tl", list("FGHIJ")))
    out = economy.build(connect(db), "c9", "2026")
    assert out is not None
    assert out.gd15.trend == Trend.ahead  # 10,000 a game, 10 games
    assert [r.gd15 for r in out.roles] == [1000.0] * 5
    assert out.gold.ahead.at_15.x == 10
    db2 = BuildDb()
    for _ in range(9):
        db2.game(Side("c9", list("ABCDE"), gold_15=6000.0), Side("tl", list("FGHIJ")))
    nine = economy.build(connect(db2), "c9", "2026")
    assert nine is not None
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


def test_map_cells_under_the_floor_are_dropped(connect: Connect) -> None:
    db = BuildDb()
    for i in range(4):
        spots = [(0.5, 0.5)] * 3 if i < 3 else [(0.1, 0.9)]
        db.game(Side("c9", list("ABCDE"), kills=spots), Side("tl", list("FGHIJ")))
    out = maps.build(connect(db), "c9", "2026", MapKind.kills)
    assert out is not None
    assert out.team.grid == GRID
    assert out.team.columns == ["cell", "side", "count"]
    assert [r[1:] for r in out.team.rows] == [[0, 9]]  # the lone spot falls under 8
    assert len(out.team.u) == len(out.team.v) == len(out.team.rows)
    assert not out.estimated
    wards = maps.build(connect(db), "c9", "2026", MapKind.wards)
    assert wards is not None
    assert wards.estimated


def test_one_game_values_stay_under_the_floor(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("c9", list("ABCDE"), gold_15=6000.0), Side("tl", list("FGHIJ")))
    one = economy.build(connect(db), "c9", "2026")
    assert one is not None
    assert [(r.gd15, r.games) for r in one.roles] == [(None, 1)] * 5
    assert {(p.cs_min, p.league.cs_min) for p in one.players} == {(None, 8.0)}  # league: 2 rows
    db.game(Side("c9", list("ABCDE"), gold_15=6000.0), Side("tl", list("FGHIJ")))
    two = economy.build(connect(db), "c9", "2026")
    assert two is not None
    assert {r.gd15 for r in two.roles} == {1000.0}
    assert {p.cs_min for p in two.players} == {8.0}


def test_economy_counts_the_wins_from_a_2000_gold_lead_at_15(connect: Connect) -> None:
    db = BuildDb()
    lead = {"gold_lead": [2500.0] * 20}
    for winner in ("blue", "blue", "blue", "red"):
        db.game(Side("c9", list("ABCDE"), extra=lead), Side("tl", list("FGHIJ")), winner=winner)
    db.game(Side("c9", list("ABCDE")), Side("tl", list("FGHIJ")))  # +100: not ahead enough
    out = economy.build(connect(db), "c9", "2026")
    assert out is not None
    assert (out.closes_when_ahead.x, out.closes_when_ahead.n) == (3, 4)
