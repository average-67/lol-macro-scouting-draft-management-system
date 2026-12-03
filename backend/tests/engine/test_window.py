from datetime import UTC, datetime, timedelta
from pathlib import Path

from lol_draft.engine.window import (
    ban_rates,
    board_window,
    likely_counts,
    likely_label,
    patch_key,
    presence,
)
from support.grid import FakeGrid, FakeTeam, game, tables_of

P1 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
P2 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)


def test_patch_order_is_numeric() -> None:
    assert sorted(["16.10", "16.9", "15.24"], key=patch_key) == ["15.24", "16.9", "16.10"]


def _grid(tmp_path: Path) -> tuple[FakeGrid, FakeTeam, FakeTeam]:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    c, d = FakeTeam.of("Kappa"), FakeTeam.of("Delta")
    grid = FakeGrid(tmp_path)
    grid.add("LEC - Spring 2026", START, game(a, b, P1, P2, patch="16.8"))
    grid.add("LEC - Spring 2026", START + timedelta(days=1), game(a, b, P1, P2, patch="16.9"))
    grid.add(
        "LCK - Split 2 2026",
        START + timedelta(days=2),
        game(c, d, ["Gwen", *P1[1:]], P2, patch="16.10"),
    )
    grid.add("LEC - Spring 2026", START + timedelta(days=3), game(a, b, P1, P2, patch="16.10"))
    return grid, a, b


def test_window_is_two_latest_patches_all_leagues(tmp_path: Path) -> None:
    grid, _, _ = _grid(tmp_path)
    t = tables_of(grid)
    w = board_window(t, START + timedelta(days=3))  # the day-3 game is not before as_of
    assert w.patches == ["16.9", "16.10"]
    assert w.games == 2
    assert w.leagues == ["LCK", "LEC"]
    assert w.thin


def test_likely_counts_and_label(tmp_path: Path) -> None:
    grid, _, _ = _grid(tmp_path)
    t = tables_of(grid)
    w = board_window(t, START + timedelta(days=3))
    counts = likely_counts(t, w)
    assert counts["top"] == {"Aatrox": 1, "Gwen": 1, "Gnar": 2}
    assert likely_label(1, w.games, w) == "1/2 games on patches 16.9-16.10, all leagues"


def test_presence_and_bans(tmp_path: Path) -> None:
    grid, _, _ = _grid(tmp_path)
    t = tables_of(grid)
    w = board_window(t, START + timedelta(days=9))
    seen, n = presence(t, w)
    assert n == 3
    assert seen["Vi"] == 3
    assert seen["BanB0"] == 3
    bans, n = ban_rates(t, w, phase1=True)
    assert bans["BanB0"] == 3
    assert "BanB4" not in bans  # blue's 5th ban is in phase 2
