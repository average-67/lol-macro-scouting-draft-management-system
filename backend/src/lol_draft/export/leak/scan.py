import logging
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from typing import TYPE_CHECKING, Any

from lol_draft.core.floor import FORBIDDEN_COLUMNS
from lol_draft.dao.app import AppDao
from lol_draft.dao.app_schema import answers, manifest
from lol_draft.dao.engine import connect
from lol_draft.export.leak.payload import (
    NOTHING,
    Finding,
    Known,
    payload,
    text_verdict,
)

if TYPE_CHECKING:
    from collections.abc import Iterable, Iterator

    from sqlalchemy import Engine

log = logging.getLogger("lol_draft.export")
JSON_TABLES = {answers.name: "payload", manifest.name: "value"}


def _columns(
    table: str, row: dict[str, object], columns: list[str], known: Known
) -> Iterator[Finding]:
    for c in columns:
        value = row[c]
        for v in value if isinstance(value, list) else [value]:
            if isinstance(v, str) and (rule := text_verdict(v, known)):
                yield Finding(table, c, rule)


# With workers each scans its share of every table's rows (by rowid) in another process.
def scan(app: Engine, known: Known = NOTHING, workers: int = 1) -> list[Finding]:
    dao = AppDao(app)
    out = _column_types(dao.types())
    path = app.url.database
    if workers < 2 or not path:  # noqa: PLR2004
        start = time.perf_counter()
        found = _rows(dao.chunks(), known)
        log.info("scan rows %.1f s", time.perf_counter() - start)
        return [*out, *found]
    with ProcessPoolExecutor(workers) as pool:
        shares = [pool.submit(_share, path, known, (k, workers)) for k in range(workers)]
        found = []
        for k, share in enumerate(shares):
            share_found, seconds = share.result()
            log.info("scan share %d of %d: %.1f s", k, workers, seconds)
            found += share_found
        return [*out, *found]


def _share(path: str, known: Known, share: tuple[int, int]) -> tuple[list[Finding], float]:
    start = time.perf_counter()
    app = connect(Path(path), read_only=True)
    try:
        return _rows(AppDao(app).chunks(share=share), known), time.perf_counter() - start
    finally:
        app.dispose()


def _column_types(types: dict[str, dict[str, str]]) -> list[Finding]:
    return [
        Finding(table, c, "forbidden_column")
        for table, columns in types.items()
        for c in columns
        if c in FORBIDDEN_COLUMNS
    ]


def _rows(stored: Iterable[tuple[str, list[dict[str, Any]]]], known: Known) -> list[Finding]:
    out = []
    for table, rows in stored:
        body = JSON_TABLES.get(table)
        for row in rows:
            keys = [c for c in row if c != body]
            found = [*_columns(table, row, keys, known)]
            if body:
                # the row's key names the place unless the key itself leaks
                at = "/".join(str(row[c]) for c in keys) if not found else table
                found += payload(table, at, row[body], known)
            out += found
    return out
