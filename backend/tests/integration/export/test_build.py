from __future__ import annotations

from typing import TYPE_CHECKING

import pytest
from sqlalchemy import func, select

from lol_draft.dao import app_schema
from lol_draft.dao.engine import connect
from lol_draft.export import build as export_build
from lol_draft.export.build import run
from lol_draft.export.exporter import Exporter
from lol_draft.export.leak.payload import Finding
from lol_draft.export.leak.scan import scan
from lol_draft.schemas.enums import Feature
from support.build_db import BuildDb, Side
from support.client import client_of
from support.grid import build_of, two_team_league, unpacked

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


def test_export_keeps_a_team_with_one_game(tmp_path: Path) -> None:
    db = BuildDb()
    alpha = Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"])
    beta = Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    solo = Side("solo", ["Ornn", "Xin Zhao", "Orianna", "Caitlyn", "Lulu"])
    db.game(alpha, solo)
    db.game(alpha, beta)
    db.game(alpha, beta)
    db.names.update({"a": "Alpha", "b": "Beta", "solo": "One-off"})
    build = db.write(tmp_path / "build.duckdb")
    out = tmp_path / "app.duckdb"
    try:
        manifest = run(build, out)
    finally:
        build.dispose()

    assert manifest.findings == 0
    assert manifest.rows["catalog_teams"] == 3


def test_export_assigns_unique_keys_to_event_names_with_colliding_slugs(tmp_path: Path) -> None:
    db = BuildDb()
    alpha = Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"])
    beta = Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    for event in ("A Event", "A-Event"):
        for _ in range(2):
            db.game(alpha, beta, event=event)
    db.names.update({"a": "Alpha", "b": "Beta"})
    build = db.write(tmp_path / "build.duckdb")
    out = tmp_path / "app.duckdb"
    try:
        manifest = run(build, out)
    finally:
        build.dispose()
    app = connect(out, read_only=True)
    try:
        with app.connect() as conn:
            windows = set(
                conn.execute(
                    select(app_schema.catalog_windows.c.window).where(
                        app_schema.catalog_windows.c.team == "alpha"
                    )
                ).scalars()
            )
    finally:
        app.dispose()

    assert manifest.findings == 0
    assert windows == {"all", "2026", "a-event", "a-event-2"}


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


A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


SEASON_2026 = [
    ("Cup X 2026", 2026, "16.1", 6),
    ("Cup X 2026", 2026, "16.2", 6),
    ("Cup X 2026", 2026, "16.3", 6),
    ("Cup Y 2026", 2026, "16.2", 6),
]


def _stored(rows: dict[str, list[dict]], table: str, window: str, team: str = "a") -> bool:
    return any(r["team"] == team and r["window"] == window for r in rows[table])


def test_every_served_range_is_a_stored_window(tmp_path: Path) -> None:
    db = BuildDb()
    for event, season, patch, n in SEASON_2026:
        for _ in range(n):
            db.game(Side("a", A5), Side("b", B5), event=event, season=season)
            db.games[-1]["patch"] = patch
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            rows = Exporter(conn).rows_of()
    finally:
        engine.dispose()

    assert _stored(rows, "catalog_windows", "2026~patches-16.2-16.2")
    assert _stored(rows, "catalog_windows", "2026~patches-16.1-16.2")
    assert "window_nesting" not in rows
    assert "suppressed" not in rows


def test_a_slice_of_one_game_is_stored(tmp_path: Path) -> None:
    db = BuildDb()
    for i in range(4):
        mine, theirs = Side("a", list("ABCDE")), Side("b", list("FGHIJ"))
        db.game(*((mine, theirs) if i < 3 else (theirs, mine)))
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            exporter = Exporter(conn)
            exporter.features = {
                f: exporter.features[f] for f in (Feature.objectives, Feature.economy)
            }
            out = exporter.rows_of()
    finally:
        engine.dispose()
    kept = {
        r["slice"]
        for r in out["answers"]
        if r["team"] == "a" and r["window"] == "2026" and r["slice"]
    }
    assert kept == {"side:blue", "side:red"}  # red has one game


def _league_rows(tmp_path: Path) -> dict[str, list[dict]]:
    db = BuildDb()
    for i in range(12):
        db.game(Side("a", A5), Side("b", B5), series=f"s{i}")
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            return unpacked(Exporter(conn).rows_of())
    finally:
        engine.dispose()


def test_workers_write_the_rows_one_process_writes(tmp_path: Path) -> None:
    db = BuildDb()
    for i in range(6):
        db.game(Side("a", A5), Side("b", B5), event=f"Event {i % 2}", season=2026)
        db.game(Side("b", B5), Side("c", A5), event=f"Event {i % 2}", season=2026)
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            alone = Exporter(conn).rows_of()
        with engine.connect() as conn:
            pooled = Exporter(conn).rows_of(workers=2)
    finally:
        engine.dispose()

    assert unpacked(pooled) == unpacked(alone)
    assert alone["answers"]


# two teams called "Example", one called "100", and an event without a year in its name
def test_export_keeps_teams_with_the_same_or_a_numeric_name(tmp_path: Path) -> None:
    db = BuildDb()
    picks, others = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"], ["Gnar", "Lulu", "Zed", "Ashe", "Lux"]
    for season in (None, 2026):
        db.game(Side("t1", picks), Side("t2", others), season=season, event=f"Cup {season}")
        db.game(Side("t3", picks), Side("t2", others), season=season, event=f"Cup {season}")
    db.names.update({"t1": "Example", "t2": "Example", "t3": "100"})
    build = db.write(tmp_path / "build.duckdb")
    out = tmp_path / "app.duckdb"
    try:
        assert run(build, out).findings == 0
    finally:
        build.dispose()
    client = client_of(out)
    played = {t["slug"]: (t["name"], t["games"]) for t in client.get("/api/teams").json()}
    assert played == {
        "example": ("Example", 1),
        "example-2": ("Example", 2),
        "team-100": ("100", 1),
    }
    seasons = client.get("/api/teams/example/filters").json()["seasons"]
    assert [s["value"] for s in seasons] == ["2026"]
