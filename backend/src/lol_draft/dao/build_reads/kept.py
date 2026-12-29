# What the export writes beside the answers: facts, teams, champions.

from typing import TYPE_CHECKING, Any

from sqlalchemy import and_, func, or_, select

from lol_draft.core.game import STARTER
from lol_draft.core.settings import GRID
from lol_draft.dao import build_schema as bs
from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.build_reads.units import dicts, played
from lol_draft.dao.build_schema import draft, games

if TYPE_CHECKING:
    from sqlalchemy import Connection, Row


CLOUD9 = "Cloud9"


def game_count(conn: Connection) -> int:
    return conn.execute(
        select(func.count()).select_from(games).where(Sources.of(games))
    ).scalar_one()


def latest_event(conn: Connection) -> str | None:
    latest = (
        select(games.c.event)
        .where(Sources.of(games))
        .order_by(games.c.started_at.desc(), games.c.game)
        .limit(1)
    )
    return conn.execute(latest).scalar_one_or_none()


def seasons(conn: Connection) -> list[int]:
    query = select(games.c.season).distinct().where(games.c.season.is_not(None), Sources.of(games))
    return sorted(conn.execute(query).scalars())


def team_game_rows(conn: Connection, team: str) -> list[Row]:
    query = (
        select(
            games.c.game,
            games.c.season,
            games.c.event,
            games.c.league,
            games.c.patch,
            games.c.blue,
            games.c.red,
            games.c.game_number,
            games.c.started_at,
        )
        .where(or_(games.c.blue == team, games.c.red == team), Sources.of(games))
        .order_by(games.c.started_at.desc(), games.c.game_number.desc(), games.c.game)
    )
    return list(conn.execute(query))


# who played for the team in each of its games, oldest game first
def team_players(conn: Connection, team: str) -> list[Row]:
    seats = played()
    query = (
        select(seats.c.game, seats.c.started_at, seats.c.name)
        .where(
            seats.c.team == team,
            seats.c.placeholder.is_not(True),
            seats.c.name.is_not(None),
        )
        .order_by(seats.c.started_at, seats.c.game, seats.c.name)
    )
    return list(conn.execute(query))


def game_events(conn: Connection) -> list[Row]:
    query = select(games.c.game, games.c.season, games.c.event, games.c.patch)
    return list(conn.execute(query.where(Sources.of(games))))


# the teams of the starter data, or those that played a game of the page leagues and every team that
# played Cloud9; None when no pages are set (every team)
def page_teams(conn: Connection) -> set[str] | None:
    if not Sources.pages:
        return None
    if STARTER in Sources.pages:
        starter = select(bs.teams.c.team).distinct()
        starter = starter.where(Sources.of(bs.teams), bs.teams.c.source == GRID)
        return set(conn.execute(starter).scalars())
    cloud9 = set(conn.execute(select(bs.names.c.team).where(bs.names.c.name == CLOUD9)).scalars())
    query = select(games.c.blue, games.c.red, games.c.league).where(Sources.of(games))
    found: set[str] = set()
    for blue, red, league in conn.execute(query):
        if league in Sources.pages or {blue, red} & cloud9:
            found |= {blue, red}
    return found - {None}


def team_names(conn: Connection) -> dict[str, str]:
    query = select(bs.names.c.team, bs.names.c.name).where(Sources.of(bs.names))
    return dict(conn.execute(query).all())


# the teams that played a counted game, with their names
def active_team_names(conn: Connection) -> dict[str, str]:
    page = page_teams(conn)
    query = select(bs.teams.c.team).distinct().where(Sources.of(bs.teams))
    active = set(conn.execute(query).scalars())
    return {
        t: n for t, n in team_names(conn).items() if t in active and (page is None or t in page)
    }


def team_seasons(conn: Connection, ids: list[str]) -> list[Row]:
    query = (
        select(
            bs.teams.c.team,
            bs.games.c.season,
            bs.games.c.event,
            bs.games.c.league,
            bs.games.c.series,
            bs.teams.c.win,
        )
        .join_from(bs.teams, bs.games, bs.teams.c.game == bs.games.c.game)
        .where(bs.teams.c.team.in_(ids), Sources.of(bs.teams))
        .order_by(bs.teams.c.started_at, bs.teams.c.game)
    )
    return list(conn.execute(query))


def champion_names(conn: Connection) -> list[str]:
    query = (
        select(bs.draft.c.champion)
        .distinct()
        .where(bs.draft.c.champion.is_not(None), Sources.of(bs.draft))
    )
    return sorted(conn.execute(query).scalars())


# League-wide picks and bans per league and patch: plain counts of a league, no team (the licence's
# results and statistics, 4(b)).
def champion_presence(conn: Connection) -> list[dict[str, Any]]:
    where = and_(
        games.c.league.is_not(None),
        games.c.patch.is_not(None),
        draft.c.champion.is_not(None),
        Sources.of(games),
    )
    join = games.join(draft, draft.c.game == games.c.game)
    game_counts = (
        select(games.c.league, games.c.patch, func.count(func.distinct(games.c.game)).label("n"))
        .select_from(join)
        .where(where)
        .group_by(games.c.league, games.c.patch)
        .subquery()
    )
    kind = draft.c.kind
    query = (
        select(
            games.c.league,
            games.c.patch,
            draft.c.champion,
            func.count().filter(kind == "pick").label("picked"),
            func.count().filter(kind == "ban").label("banned"),
            game_counts.c.n.label("games"),
        )
        .select_from(join)
        .join(
            game_counts,
            and_(game_counts.c.league == games.c.league, game_counts.c.patch == games.c.patch),
        )
        .where(where)
        .group_by(games.c.league, games.c.patch, draft.c.champion, game_counts.c.n)
        .order_by(games.c.league, games.c.patch, draft.c.champion)
    )
    return dicts(conn, query)
