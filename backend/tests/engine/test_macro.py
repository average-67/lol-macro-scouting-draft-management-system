from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from lol_draft.engine.macro import GD15_WORD_GAMES, START_SIDE_MIN, K, Macro, bh, build_macro
from lol_draft.engine.tables import Tables
from support.grid import FakeGrid, FakeTeam, game, tables_of

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)
AS_OF = START + timedelta(days=60)


def macro_of(t: Tables, team: str) -> Macro:
    macro = build_macro(t, team, AS_OF)
    assert macro is not None
    return macro


def test_season_to_date_and_short_games(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    for i in range(4):  # last season
        grid.add("LEC - Summer 2025", START - timedelta(days=200 - i), game(a, b, A5, B5))
    for i in range(3):
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5))
    grid.add("LEC - Spring 2026", START + timedelta(days=5), game(a, b, A5, B5, minutes=8.0))
    macro = build_macro(tables_of(grid), a.tid, AS_OF)
    assert macro is not None
    assert macro.vision.games.label == "3/3 games"
    assert "ward placement is not in the data" in macro.wards_cleared.text
    assert K == {"dragon": 20, "gd15": 12, "vision": 22, "wards": 19}


def test_gd15_word_needs_gap_and_games(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    gold = {p.name: 5000.0 for p in a.players} | {p.name: 4000.0 for p in b.players}
    grid = FakeGrid(tmp_path)
    for i in range(GD15_WORD_GAMES - 1):
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5, gold_15=gold))
    t = tables_of(grid)
    nine = macro_of(t, a.tid).gd15
    assert nine.team == 5000.0
    assert nine.word is None  # 9 games: too few
    grid.add("LEC - Spring 2026", START + timedelta(days=20), game(a, b, A5, B5, gold_15=gold))
    ten = macro_of(tables_of(grid), a.tid).gd15
    assert ten.word == "ahead at 15"  # 5,000 x 10 / 22 = 2,273 shrunk
    small = {p.name: 4040.0 for p in a.players} | {p.name: 4000.0 for p in b.players}
    grid2 = FakeGrid(tmp_path / "small")
    for i in range(30):
        grid2.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5, gold_15=small))
    assert macro_of(tables_of(grid2), a.tid).gd15.word is None  # 200 gold: under 500


def test_start_side_per_league_split_and_side(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    c, d = FakeTeam.of("Kappa"), FakeTeam.of("Delta")
    e, f = FakeTeam.of("Kia"), FakeTeam.of("Kib")
    grid = FakeGrid(tmp_path)
    for i in range(START_SIDE_MIN + 5):
        when = START + timedelta(days=i)
        grid.add(
            "LEC - Spring 2026", when, game(a, b, A5, B5, jungle_top={"blue": True, "red": True})
        )
        grid.add(
            "LEC - Spring 2026",
            when + timedelta(hours=3),
            game(c, d, A5, B5, jungle_top={"blue": True, "red": False}),
        )
        # another league: never top; must not enter LEC's rate
        grid.add(
            "LCK - Rounds 1-2 2026",
            when + timedelta(hours=6),
            game(e, f, A5, B5, jungle_top={"blue": False, "red": False}),
        )
    macro = macro_of(tables_of(grid), a.tid)
    assert macro.start_side["blue"].league.label == "40/40 team-games"
    assert macro.start_side["red"].league.label == "20/40 team-games"
    assert macro.start_side["blue"].jungler.label == "20/20 games"
    assert macro.start_side["red"].word is not None  # 20/20 top against 60/80 in the league


def test_bh_controls_false_discoveries() -> None:
    assert bh([0.001, 0.04, 0.5]) == pytest.approx([0.003, 0.06, 0.5])


def test_side_verdict_names_the_side(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    for i in range(40):
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5, winner="red"))
    side = macro_of(tables_of(grid), a.tid).side[0].text
    assert side.endswith("red edge beyond chance")
