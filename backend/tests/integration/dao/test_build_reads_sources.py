from datetime import date
from typing import TYPE_CHECKING

import pytest

from lol_draft.dao.build_reads.drafts import seen
from lol_draft.dao.build_reads.kept import champion_presence, page_teams, team_names
from lol_draft.dao.build_reads.results import results
from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.build_reads.units import player_rows, team_rows
from lol_draft.dao.engine import connect
from lol_draft.ingest.build import ingest
from support.open_access import world

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path


@pytest.fixture(autouse=True)
def grid_only() -> Iterator[None]:
    Sources.use(("grid",))
    yield
    Sources.use(("grid",))


def test_the_reads_keep_the_grid_rows_unless_a_setting_says_otherwise(tmp_path: Path) -> None:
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
            assert "9002" not in team_names(db)
            grid_presence = champion_presence(db)
            Sources.use(("grid", "open_access"))
            assert len(seen(db).games) == 3
            assert len(results(db)) == 3
            assert "9002" in team_names(db)
            assert champion_presence(db) != grid_presence
    finally:
        engine.dispose()


def test_a_game_before_since_is_not_read_and_pages_keep_the_league_teams(tmp_path: Path) -> None:
    grid, folder = world(tmp_path)
    out = tmp_path / "build.duckdb"
    ingest(grid.root, out, workers=1, open_access=folder)
    engine = connect(out, read_only=True)
    try:
        with engine.connect() as db:
            Sources.use(("grid", "open_access"), date(2000, 1, 1))
            assert len(seen(db).games) == 3
            league = results(db)[0]["league"]
            everyone = len(team_names(db))
            Sources.use(("grid", "open_access"), date(2100, 1, 1))
            assert not seen(db).games
            assert not results(db)
            assert not team_rows(db, "all")
            assert not player_rows(db, "all")
            Sources.use(("grid", "open_access"), None, (league,))
            assert page_teams(db)
            Sources.use(("grid", "open_access"), None, ("no such league",))
            assert page_teams(db) == set()
            Sources.use(("grid", "open_access"), None, ("starter",))
            starter = page_teams(db)
            assert starter
            assert starter < set(team_names(db))
            Sources.use(("grid", "open_access"))
            assert page_teams(db) is None
            assert everyone
    finally:
        engine.dispose()
