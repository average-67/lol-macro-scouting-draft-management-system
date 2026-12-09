from typing import TYPE_CHECKING

import pytest
from sqlalchemy import func, select

from lol_draft.dao import app_schema
from lol_draft.dao.engine import connect
from lol_draft.export.build import Exporter, _no_single_games, run
from lol_draft.export.check import scan
from support.grid import build_of, two_team_league

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Engine


@pytest.fixture(scope="module")
def synthetic_build_db(tmp_path_factory: pytest.TempPathFactory) -> Engine:
    return build_of(two_team_league(tmp_path_factory.mktemp("build")))


def test_export_round_trip(synthetic_build_db: Engine, tmp_path: Path) -> None:
    manifest = run(synthetic_build_db, tmp_path / "app.duckdb")
    assert manifest.findings == 0
    assert manifest.answers > 0
    app = connect(tmp_path / "app.duckdb", read_only=True)
    assert scan(app) == []
    with app.connect() as db:
        stored = db.execute(select(func.count()).select_from(app_schema.answers)).scalar_one()
    assert stored == manifest.answers
    assert not (tmp_path / "app.tmp").exists()


def test_a_leaking_export_never_reaches_out(
    synthetic_build_db: Engine, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(Exporter, "_filters", lambda *_: {"note": "2843071"})
    out = tmp_path / "app.duckdb"
    manifest = run(synthetic_build_db, out)
    assert {f.rule for f in manifest.issues} == {"grid_id"}
    assert not out.exists()


def test_a_rate_over_one_game_is_stored_hidden_with_no_counts() -> None:
    one = {"x": 1, "n": 1, "unit": "games"}
    many = {"x": 3, "n": 9, "unit": "games"}
    kept = _no_single_games({"one": one, "many": many})
    assert kept == {
        "one": {
            "x": 0,
            "n": 0,
            "unit": "games",
            "hidden": True,
            "low": None,
            "high": None,
            "thin": True,
        },
        "many": many,
    }
