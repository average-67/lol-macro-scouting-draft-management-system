from typing import TYPE_CHECKING

import pytest
from sqlalchemy import Column, Integer, MetaData, String, Table, select
from sqlalchemy.exc import IntegrityError

from lol_draft.dao.build_store import write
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
