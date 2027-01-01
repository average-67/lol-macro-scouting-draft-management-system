from collections import defaultdict
from typing import TYPE_CHECKING, Any

from sqlalchemy import select

from lol_draft.dao import tables as t
from lol_draft.dao.store import kept

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, Table

    from lol_draft.dao.store import Store

type PlayerGame = tuple[int, str]
type Purchase = tuple[int, str, str, str]


def _by_player_game(
    store: Store, table: Table, columns: tuple[str, ...], *where: ColumnElement[bool]
) -> dict[PlayerGame, list[Any]]:
    query = (
        select(*(table.c[name] for name in ("game", "player", *columns)))
        .where(*where)
        .order_by(*(table.c[name] for name in ("game", "player", *columns)))
    )
    out: dict[PlayerGame, list[Any]] = defaultdict(list)
    for game, player, *values in store.rows(query):
        out[game, player].append(tuple(values))
    return out


@kept
def purchases(store: Store) -> dict[PlayerGame, list[Purchase]]:
    return _by_player_game(store, t.purchases, ("t", "item", "item_id", "item_kind"))


@kept
def runes_seen(store: Store) -> dict[PlayerGame, list[tuple[str]]]:
    return _by_player_game(store, t.runes, ("rune",))


@kept
def ultimates_used(store: Store) -> dict[PlayerGame, list[tuple[int]]]:
    return _by_player_game(store, t.ultimates, ("t",))


@kept
def level_clocks(store: Store, levels: tuple[int, ...]) -> dict[PlayerGame, list[tuple[int, int]]]:
    return _by_player_game(store, t.level_ups, ("level", "t"), t.level_ups.c.level.in_(levels))
