import logging
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from typing import TYPE_CHECKING, Any

from lol_draft.core.floor import FORBIDDEN_COLUMNS, MIN_GAMES
from lol_draft.dao.app import AppDao
from lol_draft.dao.app_schema import answers, manifest
from lol_draft.dao.counters import CounterDao
from lol_draft.dao.engine import connect
from lol_draft.export.leak.payload import (
    NOTHING,
    Finding,
    Known,
    payload,
    text_verdict,
)
from lol_draft.export.leak.remainders import answer_remainders, window_remainders
from lol_draft.export.privacy.relations import is_one_game

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import Engine

log = logging.getLogger("lol_draft.export")
JSON_TABLES = {answers.name: "payload", manifest.name: "value"}
TEMPORAL = ("DATE", "TIME", "INTERVAL")  # DuckDB types of a date or time (TIMESTAMP too)
# the counter group that must reach 2 games: its key columns and the column that counts; a
# `games` column is checked on every row of every table
SPANS = {
    "role_slots": (["team", "seq"], "k"),
    "team_versus": (["team", "opponent"], "games"),
    "role_answers": (["role", "enemy"], "k"),
    "pairs": (["mate", "role"], "k"),
    "lane_pairs": (["role", "champion", "opponent"], "n"),
}


def _counters(app: Engine) -> list[Finding]:
    counters = CounterDao(app)
    out = []
    for name, (keys, column) in SPANS.items():
        if small := counters.small_groups(name, keys, column, MIN_GAMES):
            out.append(Finding(name, f"{small} groups", "one_game_group"))
    return out


def _columns(
    table: str, row: dict[str, object], columns: list[str], known: Known
) -> Iterator[Finding]:
    for c in columns:
        value = row[c]
        for v in value if isinstance(value, list) else [value]:
            if isinstance(v, str) and (rule := text_verdict(v, known)):
                yield Finding(table, c, rule)
        if c in {"games", "played"} and is_one_game(value):
            yield Finding(table, c, "one_game_group")


# the tables the remainder rules read whole
REMAINDER_TABLES = ("answers", "catalog_windows", "window_nesting")


# With workers each scans its share of every table's rows (by rowid) in another process while
# this one checks the counters and remainders; findings come table by table within each share.
def scan(app: Engine, known: Known = NOTHING, workers: int = 1) -> list[Finding]:
    dao = AppDao(app)
    out = _column_types(dao.types())
    path = app.url.database
    if workers < 2 or not path:  # noqa: PLR2004
        start = time.perf_counter()
        stored = dict(dao.tables())
        found = _rows(stored, known)
        log.info("scan rows %.1f s", time.perf_counter() - start)
        start = time.perf_counter()
        rest = _rest(app, stored)
        log.info("scan rest %.1f s", time.perf_counter() - start)
        return [*out, *found, *rest]
    with ProcessPoolExecutor(workers) as pool:
        shares = [pool.submit(_share, path, known, (k, workers)) for k in range(workers)]
        start = time.perf_counter()
        rest = _rest(app, dict(dao.tables(REMAINDER_TABLES)))
        log.info("scan rest %.1f s", time.perf_counter() - start)
        found = []
        for k, share in enumerate(shares):
            share_found, seconds = share.result()
            log.info("scan share %d of %d: %.1f s", k, workers, seconds)
            found += share_found
        return [*out, *found, *rest]


def _share(path: str, known: Known, share: tuple[int, int]) -> tuple[list[Finding], float]:
    start = time.perf_counter()
    app = connect(Path(path), read_only=True)
    try:
        return _rows(dict(AppDao(app).tables(share=share)), known), time.perf_counter() - start
    finally:
        app.dispose()


def _column_types(types: dict[str, dict[str, str]]) -> list[Finding]:
    out = [
        Finding(table, c, "forbidden_column")
        for table, columns in types.items()
        for c in columns
        if c in FORBIDDEN_COLUMNS
    ]
    out += [
        Finding(table, c, "date")
        for table, columns in types.items()
        for c, kind in columns.items()
        if kind.startswith(TEMPORAL)
    ]
    return out


def _rows(stored: dict[str, list[dict[str, Any]]], known: Known) -> list[Finding]:
    out = []
    for table, rows in stored.items():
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


def _rest(app: Engine, stored: dict[str, list[dict[str, Any]]]) -> list[Finding]:
    return [
        *_counters(app),
        *window_remainders(stored.get("catalog_windows", [])),
        *answer_remainders(
            stored.get("answers", []),
            stored.get("catalog_windows", []),
            stored.get("window_nesting", []),
        ),
    ]
