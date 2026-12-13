# Every read of the build database: module functions over a connection, so workers and
# `@per_run @cache` callers key on it. Callers add the logic; no SQL lives outside dao/.

from collections import defaultdict
from dataclasses import dataclass
from functools import cache
from typing import TYPE_CHECKING, Any, NamedTuple

from sqlalchemy import Integer, and_, case, cast, func, or_, select, true

from lol_draft.core.floor import GRID
from lol_draft.core.windows import (
    ALL,
    LAST,
    SCOPE_SEP,
    TEAM_SEP,
    last_n,
    patch_range,
    patch_version,
    slug,
)
from lol_draft.dao import build_schema as bs
from lol_draft.dao.build_schema import draft, games, players, teams
from lol_draft.dao.run_cache import per_run
from lol_draft.schemas.enums import MapKind, MapPhase, Side

if TYPE_CHECKING:
    from datetime import datetime

    from sqlalchemy import ColumnElement, Connection, Row, Subquery, Table

MIN_MINUTES = 10  # 14-wards: map play counts games of 10:00 or longer
SPOTS = {"ward_spots", "kill_spots", "death_spots", "ward_grid", "early_grid", "source"}
GAME_COLUMNS = ("series", "league", "split", "event", "season")
COLUMNS = {MapKind.wards: "ward_spots", MapKind.kills: "kill_spots", MapKind.deaths: "death_spots"}
BASE = 0.2  # x + y below this: the own base corner of the map view
# Cells are counted on the Data Dragon map image, which spans Riot units -120 to 14870 (x) and
# -120 to 14980 (y). The view's 0 and 1 are the two fountain starts, (499, 386) and
# (14445, 14316) in every feed, so a view length maps to the image by offset + scale.
IMAGE_X = (619 / 14990, 13946 / 14990)
IMAGE_Y = (506 / 15100, 13930 / 15100)
EDGE = 1 - 1e-9

# laning 0:00-14:00, mid 14:00-25:00, late 25:00 on, in game seconds (doc audit 2026-12-12, 10)
PHASES: dict[MapPhase, tuple[int, int | None]] = {
    MapPhase.laning: (0, 840),
    MapPhase.mid: (840, 1500),
    MapPhase.late: (1500, None),
}

type SpotCounts = dict[tuple[MapPhase, int, int], int]  # (phase, cell, side) -> spots


# a window key: "all", a season year, a patch range or an event slug (as in /api/filters), or
# a season or event with a patch range ("2026~patches-16.1-16.2")
def in_window(conn: Connection, window: str) -> ColumnElement[bool]:
    if window.startswith(LAST):
        return last_games(conn, window)
    scope, sep, patches = window.partition(SCOPE_SEP)
    if sep:
        return and_(in_window(conn, scope), in_window(conn, patches))
    if window == ALL:
        return true()
    if window.isdigit():
        return games.c.season == int(window)
    if span := patch_range(window):
        found = conn.execute(select(games.c.patch).distinct()).scalars()
        return games.c.patch.in_(
            [p for p in found if p is not None and span[0] <= patch_version(p) <= span[1]]
        )
    events = conn.execute(select(games.c.event).distinct()).scalars()
    return games.c.event.in_([e for e in events if e is not None and slug(e) == window])


# "last-10@<team id>": the team's latest games, and the other games of the latest season they
# fall in without the team's own games outside them (the league baseline)
def last_games(conn: Connection, window: str) -> ColumnElement[bool]:
    key, _, team = window.partition(TEAM_SEP)
    mine = or_(games.c.blue == team, games.c.red == team)
    order = (games.c.started_at.desc(), games.c.game_number.desc(), games.c.game)
    found = conn.execute(
        select(games.c.game, games.c.season).where(mine).order_by(*order).limit(last_n(key) or 0)
    ).all()
    season = max((s for _, s in found if s is not None), default=None)
    chosen = games.c.game.in_([g for g, _ in found])
    return or_(chosen, and_(games.c.season == season, ~mine))


class WindowGames(NamedTuple):
    games: list[Any]  # decided games with a first pick, in start order
    picks: list[Any]  # their draft actions, by game and sequence
    played: list[Row]  # (game, team, champion, player name), by start


def window_games(conn: Connection, window: str) -> WindowGames:
    where = and_(
        in_window(conn, window), games.c.winner.is_not(None), games.c.first_pick_team.is_not(None)
    )
    found = conn.execute(
        select(games).where(where).order_by(games.c.started_at, games.c.game_number, games.c.game)
    ).mappings()
    rows = list(found)
    ids = select(games.c.game).where(where)
    pick_query = select(draft).where(draft.c.game.in_(ids))
    picks = list(conn.execute(pick_query.order_by(draft.c.game, draft.c.seq)).mappings())
    played = select(players.c.game, players.c.team, players.c.champion, players.c.name).where(
        players.c.champion.is_not(None), players.c.name.is_not(None), players.c.game.in_(ids)
    )
    return WindowGames(rows, picks, list(conn.execute(played.order_by(players.c.started_at))))


# Maps read the omitted spot lists in SQL.
@per_run
@cache
def team_rows(conn: Connection, window: str) -> list[dict[str, Any]]:
    columns = [c for c in teams.c if c.name not in SPOTS]
    query = (
        select(*columns, *(games.c[c] for c in GAME_COLUMNS))
        .join_from(teams, games, teams.c.game == games.c.game)
        .where(in_window(conn, window), teams.c.minutes >= MIN_MINUTES)
        .order_by(teams.c.started_at, teams.c.game, teams.c.team)
    )
    return [dict(r) for r in conn.execute(query).mappings()]


@per_run
@cache
def player_rows(conn: Connection, window: str) -> list[dict[str, Any]]:
    columns = [c for c in players.c if c.name != "source"]
    red = (games.c.red == players.c.team).label("red")
    query = (
        select(*columns, *(games.c[c] for c in GAME_COLUMNS), games.c.game_number, red)
        .join_from(players, games, players.c.game == games.c.game)
        .where(in_window(conn, window))
        .order_by(players.c.started_at, players.c.game, players.c.team, players.c.player)
    )
    return [dict(r) for r in conn.execute(query).mappings()]


@per_run
@cache
def results(conn: Connection) -> list[dict[str, Any]]:
    columns = ("game", "season", "league", "blue", "red", "winner")
    query = (
        select(*(games.c[c] for c in columns))
        .where(games.c.winner.is_not(None), games.c.league.is_not(None))
        .order_by(games.c.started_at, games.c.game_number, games.c.game)
    )
    return [dict(r) for r in conn.execute(query).mappings()]


@per_run
@cache
def picks(conn: Connection) -> dict[str, dict[str, list[str]]]:
    out: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    query = select(draft.c.game, draft.c.team, draft.c.champion).where(
        draft.c.kind == "pick", draft.c.champion.is_not(None)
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
    def read(table: Table, *order: ColumnElement[Any]) -> list[dict[str, Any]]:
        cut = true() if as_of is None else table.c.started_at < as_of
        columns = [c for c in table.c if c.name != "source"]
        query = select(*columns).where(cut).order_by(*order)
        return [dict(r) for r in conn.execute(query).mappings()]

    # inside a game the players keep the roster file's order (ingest writes them so): two players
    # of a team can share a voted role, and the later one fills it
    return Seen(
        games=read(games, games.c.started_at, games.c.game_number, games.c.game),
        draft=read(draft, draft.c.game, draft.c.seq),
        players=read(players, players.c.started_at, players.c.game, players.c.position),
    )


def game_count(conn: Connection) -> int:
    return conn.execute(select(func.count()).select_from(games)).scalar_one()


def latest_event(conn: Connection) -> str | None:
    latest = select(games.c.event).order_by(games.c.started_at.desc(), games.c.game).limit(1)
    return conn.execute(latest).scalar_one_or_none()


def seasons(conn: Connection) -> list[int]:
    query = select(games.c.season).distinct().where(games.c.season.is_not(None))
    return sorted(conn.execute(query).scalars())


def team_game_rows(conn: Connection, team: str) -> list[Row]:
    query = (
        select(
            games.c.game,
            games.c.season,
            games.c.event,
            games.c.patch,
            games.c.blue,
            games.c.red,
            games.c.game_number,
        )
        .where(or_(games.c.blue == team, games.c.red == team))
        .order_by(games.c.started_at.desc(), games.c.game_number.desc(), games.c.game)
    )
    return list(conn.execute(query))


def game_events(conn: Connection) -> list[Row]:
    return list(conn.execute(select(games.c.game, games.c.season, games.c.event, games.c.patch)))


# (team, latest game start) pairs for slug collisions, oldest activity first
def team_names_by_activity(conn: Connection) -> list[Row]:
    active = select(bs.teams.c.team, func.max(bs.teams.c.started_at).label("last")).group_by(
        bs.teams.c.team
    )
    found = active.subquery()
    query = (
        select(bs.names.c.team, bs.names.c.name)
        .join_from(bs.names, found, bs.names.c.team == found.c.team)
        .order_by(found.c.last, bs.names.c.team)
    )
    return list(conn.execute(query))


def team_names(conn: Connection) -> dict[str, str]:
    return dict(conn.execute(select(bs.names.c.team, bs.names.c.name)).all())


def team_seasons(conn: Connection, ids: list[str]) -> list[Row]:
    query = (
        select(bs.teams.c.team, bs.games.c.season, bs.games.c.event)
        .join_from(bs.teams, bs.games, bs.teams.c.game == bs.games.c.game)
        .where(bs.teams.c.team.in_(ids))
        .order_by(bs.teams.c.started_at, bs.teams.c.game)
    )
    return list(conn.execute(query))


def champion_names(conn: Connection) -> list[str]:
    query = select(bs.draft.c.champion).distinct().where(bs.draft.c.champion.is_not(None))
    return sorted(conn.execute(query).scalars())


def _index(view: ColumnElement[float], image: tuple[float, float]) -> ColumnElement[float]:
    on_image = func.least(func.greatest(view * image[1] + image[0], 0.0), EDGE)
    return func.floor(on_image * GRID)


# row 0 is the top of the image (y runs up in the game), column 0 the left: cell = row * GRID + col
def cell_index(x: ColumnElement[float], y: ColumnElement[float]) -> ColumnElement[int]:
    row = GRID - 1 - _index(y, IMAGE_Y)
    return cast(row * GRID + _index(x, IMAGE_X), Integer)


# the spots of the window's games of 10:00 or longer, x, y, and the filters every count applies
def _spots(
    conn: Connection, window: str, kind: MapKind, which: ColumnElement[bool]
) -> tuple[Subquery, ColumnElement[float], ColumnElement[float], list[ColumnElement[bool]]]:
    spots = (
        select(teams.c.game, teams.c.side, func.unnest(teams.c[COLUMNS[kind]]).label("s"))
        .join_from(teams, games, teams.c.game == games.c.game)
        .where(in_window(conn, window), teams.c.minutes >= MIN_MINUTES, which)
        .subquery()
    )
    x, y = func.struct_extract(spots.c.s, "x"), func.struct_extract(spots.c.s, "y")
    where = [spots.c.s.is_not(None)]
    if kind == MapKind.wards:  # a control ward that leaves the inventory in base was sold
        where.append(x + y > BASE)
    return spots, x, y, where


def _phase(t: ColumnElement[int]) -> ColumnElement[str]:
    ends = [(t < end, p.value) for p, (_, end) in PHASES.items() if end is not None]
    return case(*ends, else_=MapPhase.late.value)


def spot_counts(
    conn: Connection, window: str, kind: MapKind, which: ColumnElement[bool]
) -> SpotCounts:
    spots, x, y, where = _spots(conn, window, kind, which)
    cell = cell_index(x, y).label("cell")
    side = case((spots.c.side == Side.red, 1), else_=0).label("side")
    phase = _phase(func.struct_extract(spots.c.s, "t")).label("phase")
    query = (
        select(phase, cell, side, func.count())
        .where(*where)
        .group_by(phase, cell, side)
        .order_by(phase, cell, side)
    )
    return {(MapPhase(p), c, sd): n for p, c, sd, n in conn.execute(query)}


# (minute, spots, games) per minute of the game, and (phase, games) per phase
def spot_minutes(
    conn: Connection, window: str, kind: MapKind, which: ColumnElement[bool]
) -> tuple[list[Row], list[Row]]:
    spots, _, _, where = _spots(conn, window, kind, which)
    t = func.struct_extract(spots.c.s, "t")
    minute = cast(func.floor(t / 60), Integer()).label("minute")
    per_minute = (
        select(minute, func.count(), func.count(spots.c.game.distinct()))
        .where(*where)
        .group_by(minute)
        .order_by(minute)
    )
    phase = _phase(t).label("phase")
    per_phase = select(phase, func.count(spots.c.game.distinct())).where(*where).group_by(phase)
    return list(conn.execute(per_minute)), list(conn.execute(per_phase))
