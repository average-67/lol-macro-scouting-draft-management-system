# What each player bought, held and leveled in the window's games.

from collections import defaultdict
from typing import TYPE_CHECKING, Any

from sqlalchemy import select

from lol_draft.dao import build_schema as bs
from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.build_reads.units import in_window
from lol_draft.dao.build_schema import games

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, Connection, Table


type PlayerGame = tuple[str, str]  # game, player


type Purchase = tuple[int, str, str, str]  # seconds, item, Data Dragon id, "finished" or "boots"


# the rows of one per-player event table in the window's games, by (game, player)
def _of_players(
    conn: Connection,
    window: str,
    table: Table,
    columns: tuple[str, ...],
    *where: ColumnElement[bool],
) -> dict[PlayerGame, list[Any]]:
    query = (
        select(table.c.game, table.c.player, *(table.c[c] for c in columns))
        .join_from(table, games, table.c.game == games.c.game)
        .where(in_window(conn, window), Sources.of(games), Sources.of(table), *where)
        .order_by(table.c.game, table.c.player, *(table.c[c] for c in columns))
    )
    out: dict[PlayerGame, list[Any]] = defaultdict(list)
    for game, player, *values in conn.execute(query).fetchall():
        out[game, player].append(tuple(values))
    return out


# the finished items and boots a player bought, in order
def purchases(conn: Connection, window: str) -> dict[PlayerGame, list[Purchase]]:
    trades = bs.item_trades
    where = (trades.c.kind == "bought", trades.c.item_kind.is_not(None), trades.c.t.is_not(None))
    return _of_players(conn, window, trades, ("t", "item", "item_id", "item_kind"), *where)


def runes_seen(conn: Connection, window: str) -> dict[PlayerGame, list[tuple[str]]]:
    held = bs.items_held
    return _of_players(conn, window, held, ("rune",), held.c.rune.is_not(None))


def ultimates_used(conn: Connection, window: str) -> dict[PlayerGame, list[tuple[int]]]:
    return _of_players(conn, window, bs.ultimates, ("t",))


# (level, seconds) of the levels asked for
def level_clocks(
    conn: Connection, window: str, levels: tuple[int, ...]
) -> dict[PlayerGame, list[tuple[int, int]]]:
    ups = bs.level_ups
    return _of_players(conn, window, ups, ("level", "t"), ups.c.level.in_(levels))
