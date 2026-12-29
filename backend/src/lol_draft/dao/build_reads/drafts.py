from collections import defaultdict
from dataclasses import dataclass
from functools import cache
from typing import TYPE_CHECKING, Any

from sqlalchemy import and_, select

from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.build_reads.units import dicts, played
from lol_draft.dao.build_schema import draft, games
from lol_draft.dao.run_cache import per_run

if TYPE_CHECKING:
    from datetime import datetime

    from sqlalchemy import ColumnElement, Connection, FromClause


@per_run
@cache
def picks(conn: Connection) -> dict[str, dict[str, list[str]]]:
    out: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    query = select(draft.c.game, draft.c.team, draft.c.champion).where(
        Sources.of(draft), draft.c.kind == "pick", draft.c.champion.is_not(None)
    )
    for game, team, champion in conn.execute(query.order_by(draft.c.game, draft.c.seq)):
        out[game][team].append(champion)
    return out


@dataclass(frozen=True, slots=True)
class Seen:
    games: list[dict[str, Any]]
    draft: list[dict[str, Any]]
    players: list[dict[str, Any]]


def seen(conn: Connection, as_of: datetime | None = None) -> Seen:
    def read(table: FromClause, *order: ColumnElement[Any]) -> list[dict[str, Any]]:
        cut = (
            Sources.of(table)
            if as_of is None
            else and_(Sources.of(table), table.c.started_at < as_of)
        )
        columns = [c for c in table.c if table is games or c.name != "source"]
        query = select(*columns).where(cut).order_by(*order)
        return dicts(conn, query)

    # inside a game the players keep the roster file's order (ingest writes them so): two players
    # of a team can share a voted role, and the later one fills it
    seats = played()
    return Seen(
        games=read(games, games.c.started_at, games.c.game_number, games.c.game),
        draft=read(draft, draft.c.game, draft.c.seq),
        players=read(seats, seats.c.started_at, seats.c.game, seats.c.position),
    )
