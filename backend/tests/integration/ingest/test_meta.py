from datetime import UTC, datetime
from typing import TYPE_CHECKING

from lol_draft.ingest.meta import Meta, league_of, season_of
from support.grid import FakeGrid, FakeTeam, game

if TYPE_CHECKING:
    from pathlib import Path

PICKS = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
OTHER = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def _grid(tmp_path: Path) -> FakeGrid:
    a, b = FakeTeam.of("Alpha", "Top ", "Jg", "Mid", "Adc", "Sup"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    grid.add(
        "LEC - Spring 2026",
        datetime(2026, 3, 1, tzinfo=UTC),
        game(a, b, PICKS, OTHER),
        game(b, a, OTHER, PICKS, valid=False),
    )
    grid.extra_rows.append({"title": "val", "game_id": "v1", "session_valid": "True"})
    grid.write()
    return grid


def test_keeps_only_valid_lol_games(tmp_path: Path) -> None:
    meta = Meta.load(_grid(tmp_path).root)
    assert len(meta.games) == 1
    assert isinstance(meta.games[0]["game"], str)
    assert meta.games[0]["league"] == "LEC"
    assert meta.games[0]["season"] == 2026


def test_trims_player_names(tmp_path: Path) -> None:
    meta = Meta.load(_grid(tmp_path).root)
    assert "Top" in [r["name"] for r in meta.rosters]
    assert len(meta.rosters) == 10


def test_league_and_season_from_event() -> None:
    assert league_of("LTA Cross-Conference - Split 1 2025") == "LTA Cross-Conference"
    assert season_of("LEC - Spring 2026") == 2026
