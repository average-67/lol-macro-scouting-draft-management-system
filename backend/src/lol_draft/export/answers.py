# What the app database's answers hold besides the team features, from the build database at
# export time: the filters per team (their windows too) and the manifest facts.

from collections import Counter
from typing import TYPE_CHECKING

from sqlalchemy import func, or_, select

from lol_draft.core.windows import slug
from lol_draft.dao.build_schema import games, names
from lol_draft.schemas.catalog import FilterEntry, Filters
from lol_draft.services.rows import ALL

if TYPE_CHECKING:
    from sqlalchemy import Connection, Row


# the facts of the export that /api/health reports: data cut (the event of the latest game), the
# team names known and the games
def health_facts(conn: Connection) -> dict[str, object]:
    count = conn.execute(select(func.count()).select_from(games)).scalar_one()
    latest = select(games.c.event).order_by(games.c.started_at.desc(), games.c.game).limit(1)
    return {
        "data_cut": conn.execute(latest).scalar_one_or_none() or "",
        "teams": conn.execute(select(func.count()).select_from(names)).scalar_one(),
        "games": count,
    }


def seasons(conn: Connection) -> list[int]:
    query = select(games.c.season).distinct().where(games.c.season.is_not(None))
    return sorted(conn.execute(query).scalars())


def _games(conn: Connection, team: str) -> list[Row]:
    query = (
        select(games.c.season, games.c.event, games.c.patch)
        .where(or_(games.c.blue == team, games.c.red == team))
        .order_by(games.c.started_at.desc(), games.c.game)
    )
    return list(conn.execute(query))


# every list newest first: values in the order of their latest game
def filters(conn: Connection, team: str) -> Filters:
    mine = _games(conn, team)

    def entries(column: str) -> list[FilterEntry]:
        counts = Counter(str(getattr(r, column)) for r in mine)
        return [FilterEntry(value=v, games=n) for v, n in counts.items()]

    seasons, events = entries("season"), entries("event")
    windows = [FilterEntry(value=ALL, games=len(mine)), *seasons]
    windows += [e.model_copy(update={"value": slug(e.value)}) for e in events]
    return Filters(seasons=seasons, events=events, patches=entries("patch"), windows=windows)


# (season, event) -> the team's games
def event_games(conn: Connection, team: str) -> Counter[tuple[str, str]]:
    return Counter((str(r.season), r.event) for r in _games(conn, team))
