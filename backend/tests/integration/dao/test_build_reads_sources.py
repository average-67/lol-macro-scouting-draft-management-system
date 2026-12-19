from typing import TYPE_CHECKING

import pytest

from lol_draft.dao.build_reads import Sources, player_rows, results, seen, team_names, team_rows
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
            assert not {"9001", "9002"} & set(team_names(db))
            Sources.use(("grid", "open_access"))
            assert len(seen(db).games) == 3
            assert len(results(db)) == 3
            assert {"9001", "9002"} <= set(team_names(db))
    finally:
        engine.dispose()
