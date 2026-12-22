from functools import cache
from typing import TYPE_CHECKING, Any

from sqlalchemy import select

from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.build_reads.units import dicts
from lol_draft.dao.build_schema import games
from lol_draft.dao.run_cache import per_run

if TYPE_CHECKING:
    from sqlalchemy import Connection


@per_run
@cache
def results(conn: Connection) -> list[dict[str, Any]]:
    columns = ("started_at", "game", "series", "season", "league", "blue", "red", "winner")
    query = (
        select(*(games.c[c] for c in columns))
        .where(Sources.of(games), games.c.winner.is_not(None), games.c.league.is_not(None))
        .order_by(games.c.started_at, games.c.game_number, games.c.game)
    )
    # an event without a year in its name has no season: before every other
    return [{**r, "season": r["season"] or 0} for r in dicts(conn, query)]
