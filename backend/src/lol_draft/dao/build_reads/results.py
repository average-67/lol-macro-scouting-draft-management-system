from functools import cache
from typing import TYPE_CHECKING, Any

from sqlalchemy import select

from lol_draft.core.rating import with_fives
from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.build_reads.units import dicts
from lol_draft.dao.build_schema import games, players
from lol_draft.dao.run_cache import per_run

if TYPE_CHECKING:
    from sqlalchemy import Connection


@per_run
@cache
def results(conn: Connection) -> list[dict[str, Any]]:
    columns = (
        "started_at",
        "game",
        "source",
        "series",
        "season",
        "league",
        "blue",
        "red",
        "winner",
    )
    query = (
        select(*(games.c[c] for c in columns))
        .where(Sources.of(games), games.c.winner.is_not(None), games.c.league.is_not(None))
        .order_by(games.c.started_at, games.c.game_number, games.c.game)
    )
    # an event without a year in its name has no season: before every other
    of = select(players.c.game, players.c.team, players.c.player).where(
        Sources.of(players), players.c.champion.is_not(None)
    )
    found = [{**r, "season": r["season"] or 0} for r in dicts(conn, query)]
    return with_fives(found, dicts(conn, of.order_by(players.c.game, players.c.position)))
