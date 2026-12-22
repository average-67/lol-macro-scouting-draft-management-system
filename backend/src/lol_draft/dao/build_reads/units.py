# The games of a window, and the team and player rows in them.

from functools import cache
from typing import TYPE_CHECKING, Any, NamedTuple

from sqlalchemy import and_, func, select, true

from lol_draft.core.maps import (
    MIN_MINUTES,
)
from lol_draft.core.windows import (
    ALL,
    event_keys,
    patch_range,
    patch_version,
    split_scope,
)
from lol_draft.dao.build_reads.sources import DETAIL_SOURCES, Sources
from lol_draft.dao.build_schema import draft, games, players, teams
from lol_draft.dao.run_cache import per_run

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, Connection, Executable, Row, Subquery


SPOTS = {"ward_spots", "kill_spots", "death_spots", "ward_grid", "early_grid", "source"}


GAME_COLUMNS = ("series", "league", "split", "event", "season", "blue", "red")


# the rows of a query as dicts; the big reads come through here, and fetching all of them at once
# costs less than a Python call per row
def dicts(conn: Connection, query: Executable) -> list[dict[str, Any]]:
    result = conn.execute(query)
    keys = list(result.keys())
    return [dict(zip(keys, row, strict=True)) for row in result.fetchall()]


# a window key: "all", a season year, a patch range or an event slug (as in /api/filters), or
# a season or event with a patch range ("2026~patches-16.1-16.2")
def in_window(conn: Connection, window: str) -> ColumnElement[bool]:
    scope, patches = split_scope(window)
    if patches:
        return and_(in_window(conn, scope), in_window(conn, patches))
    if window == ALL:
        return true()
    if window.isdigit():
        return games.c.season == int(window)
    if span := patch_range(window):
        found = conn.execute(select(games.c.patch).distinct().where(Sources.of(games))).scalars()
        return games.c.patch.in_(
            [p for p in found if p is not None and span[0] <= patch_version(p) <= span[1]]
        )
    return games.c.event.in_([e for e, key in event_window_keys(conn).items() if key == window])


# event name -> window key, over every event of the build
@per_run
@cache
def event_window_keys(conn: Connection) -> dict[str, str]:
    # fetched at once: DuckDB gives one open result per connection
    events = conn.execute(select(games.c.event).distinct().where(Sources.of(games))).scalars().all()
    years = conn.execute(select(games.c.season).distinct().where(Sources.of(games))).scalars().all()
    return event_keys(
        [e for e in events if e is not None], {ALL, *(str(s) for s in years if s is not None)}
    )


# the player rows every read starts from: a listed player without a champion sat out, and a player
# spelled two ways has the name of his latest game
def played() -> Subquery:
    latest = (
        select(players.c.player, func.arg_max(players.c.name, players.c.started_at).label("name"))
        .where(Sources.of(players), players.c.name.is_not(None))
        .group_by(players.c.player)
        .subquery()
    )
    name = func.coalesce(latest.c.name, players.c.name).label("name")
    return (
        select(*(name if c.name == "name" else c for c in players.c))
        .outerjoin_from(players, latest, players.c.player == latest.c.player)
        .where(Sources.of(players), players.c.champion.is_not(None))
        .subquery("played")
    )


class WindowGames(NamedTuple):
    games: list[Any]  # decided games with a first pick, in start order
    picks: list[Any]  # their draft actions, by game and sequence
    played: list[Row]  # (game, team, champion, player name), by start


def window_games(conn: Connection, window: str) -> WindowGames:
    where = and_(
        in_window(conn, window),
        Sources.of(games),
        games.c.winner.is_not(None),
        games.c.first_pick_team.is_not(None),
    )
    found = conn.execute(
        select(games).where(where).order_by(games.c.started_at, games.c.game_number, games.c.game)
    ).mappings()
    rows = list(found)
    ids = select(games.c.game).where(where)
    pick_query = select(draft).where(draft.c.game.in_(ids))
    drafted = list(conn.execute(pick_query.order_by(draft.c.game, draft.c.seq)).mappings())
    seats = played()
    named = select(seats.c.game, seats.c.team, seats.c.champion, seats.c.name).where(
        seats.c.name.is_not(None), seats.c.game.in_(ids)
    )
    return WindowGames(rows, drafted, list(conn.execute(named.order_by(seats.c.started_at))))


# Maps read the omitted spot lists in SQL.
@per_run
@cache
def team_rows(conn: Connection, window: str) -> list[dict[str, Any]]:
    columns = [c for c in teams.c if c.name not in SPOTS]
    query = (
        select(
            *columns,
            *(games.c[c] for c in GAME_COLUMNS),
            teams.c.source.in_(DETAIL_SOURCES).label("detail"),
        )
        .join_from(teams, games, teams.c.game == games.c.game)
        .where(in_window(conn, window), Sources.of(games), teams.c.minutes >= MIN_MINUTES)
        .order_by(teams.c.started_at, teams.c.game, teams.c.team)
    )
    return dicts(conn, query)


# the team rows of games with in-game detail: what every detail feature reads
@per_run
@cache
def detail_team_rows(conn: Connection, window: str) -> list[dict[str, Any]]:
    return [r for r in team_rows(conn, window) if r["detail"]]


@per_run
@cache
def player_rows(conn: Connection, window: str) -> list[dict[str, Any]]:
    seats = played()
    columns = [c for c in seats.c if c.name != "source"]
    red = (games.c.red == seats.c.team).label("red")
    query = (
        select(
            *columns,
            *(games.c[c] for c in GAME_COLUMNS),
            games.c.game_number,
            games.c.minutes,
            red,
            seats.c.source.in_(DETAIL_SOURCES).label("detail"),
        )
        .join_from(seats, games, seats.c.game == games.c.game)
        .where(in_window(conn, window), Sources.of(games))
        .order_by(seats.c.started_at, seats.c.game, seats.c.team, seats.c.player)
    )
    return dicts(conn, query)


@per_run
@cache
def detail_player_rows(conn: Connection, window: str) -> list[dict[str, Any]]:
    return [r for r in player_rows(conn, window) if r["detail"]]
