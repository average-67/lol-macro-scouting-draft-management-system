from datetime import UTC, datetime, timedelta
from pathlib import Path

import polars as pl

from lol_draft.engine.roster import _player, current_roster, roster_kept
from support.grid import FakeGrid, FakePlayer, FakeTeam, game, tables_of

P1 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
P2 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 1, 10, tzinfo=UTC)
AS_OF = START + timedelta(days=200)


def lineup(team: FakeTeam, top: FakePlayer) -> FakeTeam:
    return FakeTeam(team.name, [top, *team.players[1:]], tid=team.tid)


def test_latest_game_wins_over_most_games(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    sub = FakePlayer("Sub")
    grid = FakeGrid(tmp_path)
    for i in range(6):
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, P1, P2))
    grid.add("LEC - Spring 2026", START + timedelta(days=9), game(lineup(a, sub), b, P1, P2))
    t = tables_of(grid)
    roster = current_roster(t, a.tid, AS_OF)
    top = next(p for p in roster.players if p.role == "top")
    assert top.name == "Sub"
    assert top.games == 1
    assert top.thin
    assert [p.role for p in roster.players] == ["top", "jungle", "mid", "bot", "support"]


def test_placeholder_is_skipped(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    for i in range(3):
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, P1, P2))
    grid.add(
        "LEC - Spring 2026",
        START + timedelta(days=9),
        game(lineup(a, FakePlayer("LECTest1")), b, P1, P2),
    )
    t = tables_of(grid)
    roster = current_roster(t, a.tid, AS_OF)
    top = next(p for p in roster.players if p.role == "top")
    assert top.name == a.players[0].name
    assert len(roster.players) == 5


def test_pool_rates_and_not_thin_at_10(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    for i in range(10):
        picks = ["Gwen" if i < 3 else "Aatrox", *P1[1:]]
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, picks, P2))
    t = tables_of(grid)
    top = current_roster(t, a.tid, AS_OF).players[0]
    assert not top.thin
    assert [(e.champion, e.rate.label) for e in top.pool] == [
        ("Aatrox", "7/10 games"),
        ("Gwen", "3/10 games"),
    ]


def test_kept_counts_core_five_against_previous_event(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    new = FakeTeam("Alpha", [FakePlayer("N1"), FakePlayer("N2"), *a.players[2:]], tid=a.tid)
    grid = FakeGrid(tmp_path)
    for i in range(5):
        grid.add("LEC - Winter 2026", START + timedelta(days=i), game(a, b, P1, P2))
    for i in range(5):
        grid.add("LEC - Spring 2026", START + timedelta(days=40 + i), game(new, b, P1, P2))
    t = tables_of(grid)
    assert roster_kept(t, a.tid, AS_OF) == 3
    assert roster_kept(t, a.tid, START + timedelta(days=30)) is None
    assert current_roster(t, a.tid, AS_OF).kept == 3


def test_team_without_games(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    grid.add("LEC - Spring 2026", START, game(a, b, P1, P2))
    t = tables_of(grid)
    roster = current_roster(t, a.tid, START)
    assert roster.players == []
    assert roster.kept is None


def test_split_note_when_league_moved_on(tmp_path: Path) -> None:
    a, b, c, d = (FakeTeam.of(n) for n in ("Alpha", "Beta", "Gamma", "Delta"))
    grid = FakeGrid(tmp_path)
    grid.add("LEC - Winter 2026", START, game(a, b, P1, P2))
    grid.add("LEC - Spring 2026", START + timedelta(days=30), game(c, d, P1, P2))
    t = tables_of(grid)
    assert current_roster(t, a.tid, AS_OF).note == (
        "lineup from LEC - Winter 2026; the league has played since: confirm before the series"
    )
    assert current_roster(t, c.tid, AS_OF).note is None


def test_pool_skips_rows_without_champion() -> None:
    rows = pl.DataFrame(
        {
            "player": ["p", "p"],
            "name": ["P", "P"],
            "season": [2026, 2026],
            "champion": ["Ahri", None],
        }
    )
    player = _player(rows, "p", "mid")
    assert [e.champion for e in player.pool] == ["Ahri"]
    assert player.games == 2
