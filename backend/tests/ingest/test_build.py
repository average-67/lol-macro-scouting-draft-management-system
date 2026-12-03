from datetime import UTC, datetime
from pathlib import Path

import polars as pl

from lol_draft.engine.tables import Tables
from lol_draft.ingest.build import build_tables
from support.grid import FakeGrid, FakeTeam, game

PICKS = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
OTHER = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def make(tmp_path: Path) -> Path:
    a = FakeTeam.of("Alpha", "Atop", "Ajg", "Amid", "Aadc", "LECTest1")
    b = FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path / "grid")
    grid.add(
        "LEC - Spring 2026",
        datetime(2026, 3, 1, tzinfo=UTC),
        game(a, b, PICKS, OTHER, dragons={"blue": 2, "red": 1}),
        game(b, a, OTHER, PICKS, winner="red"),
    )
    grid.add("LEC - Spring 2026", datetime(2026, 3, 8, tzinfo=UTC), game(a, b, PICKS, OTHER))
    grid.write()
    out = tmp_path / "tables"
    build_tables(grid.root, out, workers=1)
    return out


def test_builds_four_tables(tmp_path: Path) -> None:
    t = Tables.load(make(tmp_path))
    assert t.games.height == 3
    assert t.draft.height == 60
    assert t.players.height == 30
    assert t.teams.height == 6


def test_roles_placeholder_and_draft_roles(tmp_path: Path) -> None:
    t = Tables.load(make(tmp_path))
    roles = dict(
        t.players.filter(pl.col("champion").is_in(PICKS))
        .select("champion", "role")
        .unique()
        .iter_rows()
    )
    assert roles == {
        "Aatrox": "top",
        "Vi": "jungle",
        "Ahri": "mid",
        "Jinx": "bot",
        "Nami": "support",
    }
    assert t.players.filter(pl.col("placeholder"))["name"].unique().to_list() == ["LECTest1"]
    assert t.draft.filter(pl.col("kind") == "pick")["role"].null_count() == 0
    assert t.draft.filter(pl.col("seq") <= 6)["phase"].unique().to_list() == [1]
    assert t.draft.filter(pl.col("seq") == 13)["phase"].to_list() == [2, 2, 2]


def test_team_rows(tmp_path: Path) -> None:
    t = Tables.load(make(tmp_path))
    first = t.teams.sort("started_at").head(2)
    assert sorted(first["dragons"].to_list()) == [1, 2]
    assert first["dragons_total"].to_list() == [3, 3]
    assert t.games["first_pick_team"].null_count() == 0


def test_before_keeps_only_earlier_games(tmp_path: Path) -> None:
    t = Tables.load(make(tmp_path))
    second = t.games.sort("started_at")["started_at"][1]
    early = t.before(second)
    assert early.games.height == 1
    assert early.draft.height == 20
    assert early.players.height == 10
    assert early.teams.height == 2
