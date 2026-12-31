from collections import defaultdict
from dataclasses import dataclass
from typing import TYPE_CHECKING

from sqlalchemy import select

from lol_draft.core.draft.pools import ROLES
from lol_draft.core.windows import ALL
from lol_draft.dao import tables as t
from lol_draft.dao.reads.games import games
from lol_draft.dao.reads.seats import player_rows
from lol_draft.dao.store import kept

if TYPE_CHECKING:
    from datetime import datetime

    from lol_draft.dao.reads.games import Row
    from lol_draft.dao.store import Store

SEATS = {role: i for i, role in enumerate(ROLES)}


def draft_steps(store: Store) -> list[Row]:
    c = t.draft.c
    query = select(t.draft).where(store.in_scope(t.draft)).order_by(c.game, c.seq)
    return store.dicts(query)


@kept
def picks(store: Store) -> dict[int, dict[str, list[str]]]:
    c = t.draft.c
    query = (
        select(c.game, c.team, c.champion)
        .where(store.in_scope(t.draft), c.kind == "pick", c.champion.is_not(None))
        .order_by(c.game, c.seq)
    )
    out: dict[int, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    for game, team, champion in store.rows(query):
        out[game][team].append(champion)
    return out


@dataclass(frozen=True, slots=True)
class Seen:
    games: list[Row]
    draft: list[Row]
    players: list[Row]


def seen(store: Store, as_of: datetime | None = None) -> Seen:
    def before(rows: list[Row]) -> list[Row]:
        return rows if as_of is None else [r for r in rows if r["started_at"] < as_of]

    players = sorted(
        before(player_rows(store, ALL)),
        key=lambda p: (p["started_at"], p["game"], p["team"], SEATS.get(p["role"], len(SEATS))),
    )
    return Seen(before(games(store)), before(draft_steps(store)), players)
