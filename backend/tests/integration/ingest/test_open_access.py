from datetime import UTC, datetime
from typing import TYPE_CHECKING

import pytest
from sqlalchemy import func, select

from lol_draft.dao import app_schema, build_schema
from lol_draft.dao.build_reads import Sources, player_rows, results, seen, team_names, team_rows
from lol_draft.dao.engine import connect
from lol_draft.export.writer import run
from lol_draft.ingest.build import ingest
from support import open_access
from support.grid import FakeGrid, FakeTeam, game

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

    from sqlalchemy import Engine, Table

PICKS = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
OTHER = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
EVENT = "LEC - Spring 2026"
NEW = ["Ornn", "Xin Zhao", "Orianna", "Caitlyn", "Lulu"]


@pytest.fixture(autouse=True)
def grid_only() -> Iterator[None]:
    Sources.use(("grid",))
    yield
    Sources.use(("grid",))


def world(tmp_path: Path) -> tuple[FakeGrid, Path]:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path / "grid")
    first, second = game(a, b, PICKS, OTHER), game(b, a, OTHER, PICKS, winner="red")
    grid.add(EVENT, datetime(2026, 3, 1, tzinfo=UTC), first, second)
    grid.write()
    other = open_access.team("9001", "Gamma", NEW, side="blue", won=True)
    rival = open_access.team("9002", "Delta", OTHER, side="red", won=False)
    folder = tmp_path / "oa"
    open_access.write(
        folder,
        {
            grid.series[0].sid: (
                f"{EVENT} (Regular: Week 1)",
                [open_access.of_fake(first, 1), open_access.of_fake(second, 2)],
            ),
            "7001": (f"{EVENT} (Regular: Week 2)", [open_access.game("g-new", 1, other, rival)]),
        },
    )
    return grid, folder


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


def test_no_folder_is_skipped(tmp_path: Path) -> None:
    grid, _ = world(tmp_path)
    report = ingest(grid.root, tmp_path / "build.duckdb", workers=1, open_access=tmp_path / "none")
    assert not [k for k in report.counts if k.startswith("open_access:")]


def test_reads_ignore_open_access_by_default(tmp_path: Path) -> None:
    grid, folder = world(tmp_path)
    out = tmp_path / "build.duckdb"
    ingest(grid.root, out, workers=1, open_access=folder)
    engine = connect(out, read_only=True)
    try:
        with engine.connect() as db:
            assert len(seen(db).games) == 2
            assert len(results(db)) == 2
            assert len(team_rows(db, "all")) == 4
            assert len(player_rows(db, "all")) == 20
            assert not {"9001", "9002"} & set(team_names(db))
            Sources.use(("grid", "open_access"))
            assert len(seen(db).games) == 3
            assert len(results(db)) == 3
            assert {"9001", "9002"} <= set(team_names(db))
    finally:
        engine.dispose()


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
