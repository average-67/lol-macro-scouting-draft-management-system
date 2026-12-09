from typing import TYPE_CHECKING

import pytest
from sqlalchemy import func, select

from lol_draft.dao import app_schema
from lol_draft.dao.engine import connect
from lol_draft.export import build as export_build
from lol_draft.export.build import Exporter, _no_single_games, run
from lol_draft.export.check import Finding, scan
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


@pytest.mark.parametrize("failure", ["finding", "exception"])
def test_failed_export_cleans_its_temp_and_preserves_existing_files(
    synthetic_build_db: Engine, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, failure: str
) -> None:
    out = tmp_path / "app.duckdb"
    other = tmp_path / "app.tmp"
    out.write_text("existing app")
    other.write_text("other work")

    def fail_scan(*_args: object) -> list[Finding]:
        if failure == "exception":
            msg = "scan failed"
            raise RuntimeError(msg)
        return [Finding("answers", "synthetic", "leak")]

    monkeypatch.setattr(export_build, "scan", fail_scan)
    if failure == "exception":
        with pytest.raises(RuntimeError, match="scan failed"):
            run(synthetic_build_db, out)
    else:
        assert run(synthetic_build_db, out).findings == 1
    assert out.read_text() == "existing app"
    assert other.read_text() == "other work"
    assert set(tmp_path.iterdir()) == {out, other}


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
