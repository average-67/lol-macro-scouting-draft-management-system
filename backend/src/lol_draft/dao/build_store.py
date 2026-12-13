import os
import tempfile
from pathlib import Path
from typing import TYPE_CHECKING, Any

from sqlalchemy import MetaData, func, insert, select, text, union

from lol_draft.dao.build_schema import games, names, players
from lol_draft.dao.build_schema import metadata as build_metadata
from lol_draft.dao.engine import connect

if TYPE_CHECKING:
    from sqlalchemy import Engine, Table


# The deployed app database uses zstd compression for every column.
def write(
    rows: dict[str, list[dict[str, Any]]],
    out: Path,
    metadata: MetaData = build_metadata,
    *,
    zstd: bool = False,
) -> dict[str, int]:
    out.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(prefix=f".{out.name}.", suffix=".tmp", dir=out.parent)
    tmp = Path(name)
    os.close(fd)
    try:
        tmp.unlink()
        engine = connect(tmp, read_only=False)
        try:
            metadata.create_all(engine)
            with engine.begin() as db:
                if zstd:
                    db.execute(text("SET force_compression = 'zstd'"))
                for table in metadata.sorted_tables:
                    if rows.get(table.name):
                        db.execute(insert(table), _in_key_order(table, rows[table.name]))
            with engine.connect() as db:
                counts = {
                    t.name: db.execute(select(func.count()).select_from(t)).scalar_one()
                    for t in metadata.sorted_tables
                }
        finally:
            engine.dispose()
        tmp.replace(out)
        return counts
    finally:
        tmp.unlink(missing_ok=True)


# Rows go in primary key order: the min-max statistics of the key columns then narrow a lookup by
# key to the rows that hold it (an answer read took 12 ms on an unsorted table, under 1 ms sorted).
def _in_key_order(table: Table, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    key = [c.name for c in table.primary_key.columns]
    return sorted(rows, key=lambda r: tuple(r.get(c, "") for c in key)) if key else rows


# every GRID ID of the build tables, and the public player handles (some all digits, "113"): what
# the leak scan looks for in the app database
def known_ids(build: Engine) -> tuple[set[str], set[str]]:
    ids = union(
        select(games.c.game),
        select(games.c.series),
        select(names.c.team),
        select(players.c.player),
    )
    handles = select(players.c.name).distinct().where(players.c.name.is_not(None))
    with build.connect() as db:
        return set(db.execute(ids).scalars()), set(db.execute(handles).scalars())
