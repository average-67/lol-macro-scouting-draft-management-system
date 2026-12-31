from typing import TYPE_CHECKING

from sqlalchemy import select

from lol_draft.dao import tables as t

if TYPE_CHECKING:
    from sqlalchemy import Table

    from lol_draft.dao.reads.games import Row
    from lol_draft.dao.store import Store


def _of(store: Store, table: Table, game: int, *order: str) -> list[Row]:
    c = table.c
    return store.dicts(select(table).where(c.game == game).order_by(*(c[name] for name in order)))


def seats_of(store: Store, game: int) -> list[Row]:
    return _of(store, t.player_games, game, "team", "player")


def takes_of(store: Store, game: int) -> list[Row]:
    return _of(store, t.takes, game, "t", "kind", "team")


def kills_of(store: Store, game: int) -> list[Row]:
    return _of(store, t.kills, game, "t", "team", "victim")


def movement_of(store: Store, game: int) -> list[Row]:
    return _of(store, t.movement, game, "t", "team", "player")


def gold_of(store: Store, game: int, team: str) -> list[Row]:
    c = t.gold_leads.c
    query = select(c.minute, c.gold_lead).where(c.game == game, c.team == team)
    return store.dicts(query.order_by(c.minute))


def wards_of(store: Store, game: int) -> list[Row]:
    return _of(store, t.ward_places, game, "t", "team", "map_x", "map_y")


def ultimates_of(store: Store, game: int) -> list[Row]:
    return _of(store, t.ultimates, game, "t", "player")


def levels_of(store: Store, game: int) -> list[Row]:
    return _of(store, t.level_ups, game, "t", "player", "level")


def items_of(store: Store, game: int) -> list[Row]:
    return _of(store, t.purchases, game, "t", "player", "item_id")
