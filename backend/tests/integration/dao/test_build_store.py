from typing import TYPE_CHECKING

import pytest
from sqlalchemy import Column, Integer, MetaData, String, Table, select
from sqlalchemy.exc import IntegrityError

from lol_draft.dao import build_schema
from lol_draft.dao.build_store import known_ids, write
from lol_draft.dao.engine import connect

if TYPE_CHECKING:
    from pathlib import Path


def test_failed_build_write_preserves_the_previous_database(tmp_path: Path) -> None:
    metadata = MetaData()
    rows = Table(
        "test_rows",
        metadata,
        Column("id", Integer, primary_key=True, autoincrement=False),
        Column("value", String, nullable=False),
    )
    out = tmp_path / "build.duckdb"
    write({"test_rows": [{"id": 1, "value": "existing"}]}, out, metadata)

    with pytest.raises(IntegrityError):
        write({"test_rows": [{"id": 2, "value": None}]}, out, metadata)

    engine = connect(out, read_only=True)
    try:
        with engine.connect() as db:
            assert db.execute(select(rows.c.id, rows.c.value)).all() == [(1, "existing")]
    finally:
        engine.dispose()
    assert set(tmp_path.iterdir()) == {out}


def test_a_name_that_is_only_its_own_id_is_no_public_name(tmp_path: Path) -> None:
    out = tmp_path / "build.duckdb"
    rows = {
        "players": [
            {"player": "11", "name": "369", "source": "grid"},
            {"player": "12", "name": "12", "source": "grid"},
        ],
        "names": [
            {"team": "369", "name": "Team", "source": "grid"},
            {"team": "370", "name": "370", "source": "grid"},
        ],
    }
    write(rows, out, build_schema.metadata)
    ids, handles = known_ids(connect(out, read_only=True))
    assert ids >= {"11", "12", "369", "370"}
    assert handles == {"369", "Team"}
