from typing import TYPE_CHECKING

from sqlalchemy import select

from lol_draft.core.numbers.rating import with_fives
from lol_draft.dao import tables as t
from lol_draft.dao.reads.games import games
from lol_draft.dao.store import kept

if TYPE_CHECKING:
    from lol_draft.dao.reads.games import Row
    from lol_draft.dao.store import Store


@kept
def results(store: Store) -> list[Row]:
    c = t.player_games.c
    query = (
        select(c.game, c.team, c.player)
        .where(store.in_scope(t.player_games))
        .order_by(c.game, c.player)
    )
    return with_fives([dict(g) for g in games(store)], store.dicts(query))
