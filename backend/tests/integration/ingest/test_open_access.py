from typing import TYPE_CHECKING

import pytest
from sqlalchemy import func, select

from lol_draft.dao import app_schema, build_schema
from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.engine import connect
from lol_draft.export.writer import run
from lol_draft.ingest.build import ingest
from support.open_access import OTHER, world

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Engine, Table


@pytest.fixture(autouse=True)
def grid_only() -> Iterator[None]:
    Sources.use(("grid",))
    yield
    Sources.use(("grid",))


def count(engine: Engine, table: Table, **where: str) -> int:
    query = select(func.count()).select_from(table)
    for k, v in where.items():
        query = query.where(table.c[k] == v)
    with engine.connect() as db:
        return db.execute(query).scalar_one()


def test_open_access_is_a_second_source(tmp_path: Path) -> None:
    grid, folder = world(tmp_path)
    out = tmp_path / "build.duckdb"
    report = ingest(grid.root, out, workers=1, open_access=folder)
    c = report.counts
    assert (c["open_access:series_added"], c["open_access:series_in_starter_data"]) == (1, 1)
    assert c["open_access:overlap_games"] == 2
    for field in ("sides", "winner", "first_pick_team", "event", "stage", "patch", "length"):
        assert c[f"open_access:overlap_{field}"] == 2, field
    assert (c["open_access:overlap_draft_steps"], c["open_access:overlap_draft_steps_same"]) == (
        40,
        40,
    )
    assert (c["open_access:overlap_champions"], c["open_access:overlap_champions_same"]) == (20, 20)
    engine = connect(out, read_only=True)
    try:
        assert count(engine, build_schema.games, source="grid") == 2
        assert count(engine, build_schema.games, source="open_access") == 1
        assert count(engine, build_schema.players, source="open_access") == 10
        assert count(engine, build_schema.draft, source="open_access") == 16
        assert count(engine, build_schema.names, source="open_access") == 2
        with engine.connect() as db:
            roles = db.execute(
                select(build_schema.players.c.champion, build_schema.players.c.role).where(
                    build_schema.players.c.source == "open_access",
                    build_schema.players.c.team == "9002",
                )
            ).all()
        # champions the starter data saw in a role keep it
        assert dict(roles) == dict(
            zip(OTHER, ["top", "jungle", "mid", "bot", "support"], strict=True)
        )
    finally:
        engine.dispose()


def test_a_missing_folder_is_skipped_with_a_log_line(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    grid, _ = world(tmp_path)
    caplog.set_level("INFO", logger="lol_draft")
    report = ingest(grid.root, tmp_path / "build.duckdb", workers=1, open_access=tmp_path / "none")
    assert not [k for k in report.counts if k.startswith("open_access:")]
    assert "open access folder not found" in caplog.text


def test_a_series_already_in_grid_is_skipped_with_a_log_line(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    grid, folder = world(tmp_path)
    caplog.set_level("INFO", logger="lol_draft")
    ingest(grid.root, tmp_path / "build.duckdb", workers=1, open_access=folder)
    assert "open access: 1 series already in grid skipped" in caplog.text


def test_export_ignores_open_access_by_default(tmp_path: Path) -> None:
    grid, folder = world(tmp_path)
    answers = {}
    for name, found in (("plain", None), ("both", folder)):
        out = tmp_path / name / "build.duckdb"
        ingest(grid.root, out, workers=1, open_access=found)
        engine = connect(out, read_only=True)
        try:
            manifest = run(engine, tmp_path / name / "app.duckdb")
        finally:
            engine.dispose()
        assert manifest.findings == 0
        app = connect(tmp_path / name / "app.duckdb", read_only=True)
        try:
            with app.connect() as db:
                answers[name] = db.execute(
                    select(app_schema.answers).order_by(*app_schema.answers.primary_key.columns)
                ).all()
        finally:
            app.dispose()
    assert answers["plain"]
    assert answers["plain"] == answers["both"]
