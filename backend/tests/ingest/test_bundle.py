import json
from datetime import UTC, datetime, timedelta
from pathlib import Path

import polars as pl
import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from lol_draft.engine.tables import Tables
from lol_draft.ingest.bundle import load_bundle, write_bundle
from lol_draft.ingest.scan import scan
from support.grid import FakeGrid, FakeTeam, game, tables_of

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)


@pytest.fixture(scope="module")
def built(tmp_path_factory: pytest.TempPathFactory) -> tuple[FakeGrid, Tables, Path]:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path_factory.mktemp("grid"))
    gold = {"Alptop": 6000.0, "Bettop": 5000.0}
    for i in range(6):
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5, gold_15=gold))
    t = tables_of(grid)
    out = tmp_path_factory.mktemp("bundle")
    write_bundle(t, out)
    return grid, t, out


def test_bundle_has_no_grid_ids(built: tuple[FakeGrid, Tables, Path]) -> None:
    grid, t, out = built
    assert scan([out], grid.root / "meta") == []
    ids = {*t.games["game"].to_list(), *t.games["series"].to_list(), *t.names["team"].to_list()}
    for path in out.glob("*.parquet"):
        frame = pl.read_parquet(path)
        for column in frame.columns:
            if frame[column].dtype == pl.String:
                assert not ids & set(frame[column].drop_nulls().to_list()), (path.name, column)
    players = pl.read_parquet(out / "players.parquet")
    assert "gold_15" not in players.columns
    assert "net_worth" not in players.columns


def test_scanner_flags_planted_id_and_box_key(
    built: tuple[FakeGrid, Tables, Path], tmp_path: Path
) -> None:
    grid, t, _ = built
    planted = tmp_path / "answer.json"
    planted.write_text(json.dumps({"rows": [{"note": t.games["game"][0]}], "net_worth": 1}))
    found = scan([planted], grid.root / "meta")
    assert {f.what for f in found} >= {"grid id", "box-score key"}


def test_app_on_bundle(built: tuple[FakeGrid, Tables, Path]) -> None:
    _, _, out = built
    bundle = load_bundle(out)
    client = TestClient(create_app(bundle.tables, macro=bundle.macro))
    body = {"teams": ["alpha", "beta"], "best_of": 3, "game1_holder": "alpha"}
    assert client.post("/api/draft/board", json=body).status_code == 200
    assert client.get("/api/report/alpha?opponent=beta").status_code == 200
    macro = client.get("/api/macro/alpha")
    assert macro.status_code == 200
    assert macro.json()["gd15"]["games"]["n"] == 6
    live = {
        "teams": ["alpha", "beta"],
        "best_of": 3,
        "games": [
            {
                "blue": "beta",
                "red": "alpha",
                "first_pick": "beta",
                "actions": [
                    {"kind": "ban", "team": t, "champion": c}
                    for t, c in zip(
                        ["beta", "alpha"] * 3,
                        ["Zed", "Lux", "Kayn", "Zoe", "Yone", "Vex"],
                        strict=True,
                    )
                ]
                + [{"kind": "pick", "team": "beta", "champion": "Gnar"}],
            }
        ],
    }
    ledger = client.post("/api/series/ledger", json=live).json()
    gnar = next(a for a in ledger["answers_left"] if a["champion"] == "Gnar")
    assert [c["champion"] for c in gnar["open"]] == ["Aatrox"]  # from the lane aggregate
