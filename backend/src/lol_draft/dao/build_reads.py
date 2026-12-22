# Every read of the build database: module functions over a connection; `@per_run`
# callers key on it. Callers add the logic; no SQL lives outside dao/.

from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import date
from functools import cache
from typing import TYPE_CHECKING, Any, NamedTuple

from sqlalchemy import Date, Integer, and_, case, cast, func, not_, or_, select, true, tuple_

from lol_draft.core.floor import GRID
from lol_draft.core.maps import (
    BASE,
    EDGE,
    GRIDS,
    IMAGE_X,
    IMAGE_Y,
    MIN_MINUTES,
    PHASES,
    VISION_KINDS,
    WARD_GAP,
)
from lol_draft.core.settings import GRID as GRID_SOURCE
from lol_draft.core.windows import (
    ALL,
    event_keys,
    patch_range,
    patch_version,
    split_scope,
)
from lol_draft.dao import build_schema as bs
from lol_draft.dao import run_cache
from lol_draft.dao.build_schema import draft, games, players, teams
from lol_draft.dao.run_cache import per_run
from lol_draft.schemas.enums import MapKind, MapPhase, Side

if TYPE_CHECKING:
    from datetime import datetime

    from sqlalchemy import ColumnElement, Connection, Executable, Row, Subquery, Table

# Sources that carry the in-game detail (event feed: objectives, wards, vision, gold, creep score).
# Open Access has results, minutes, drafts and net worth only, so a detail feature counts these
# games alone, in its numerator and its denominator.
DETAIL_SOURCES = (GRID_SOURCE,)
SPOTS = {"ward_spots", "kill_spots", "death_spots", "ward_grid", "early_grid", "source"}
CLOUD9 = "Cloud9"
GAME_COLUMNS = ("series", "league", "split", "event", "season", "blue", "red")
COLUMNS = {MapKind.wards: "ward_spots", MapKind.kills: "kill_spots", MapKind.deaths: "death_spots"}
type SpotCounts = dict[tuple[MapPhase, int, int], int]  # (phase, cell, side) -> spots


# The rows the reads below keep: the build database may hold more than the GRID starter data
# (`source` of each row) and games from before `since`; the export and the evaluation read only
# what `use` was given. `pages` are the leagues whose teams get team pages (empty: every team).
class Sources:
    chosen: tuple[str, ...] = (GRID_SOURCE,)
    since: date | None = None
    pages: tuple[str, ...] = ()

    @classmethod
    def use(
        cls,
        sources: tuple[str, ...],
        since: date | None = None,
        pages: tuple[str, ...] = (),
    ) -> None:
        cls.chosen, cls.since, cls.pages = sources, since, pages
        run_cache.clear()

    # a table without a start time (the objective and ward rows) is always read through its game
    @classmethod
    def of(cls, table: Table) -> ColumnElement[bool]:
        return and_(table.c.source.in_(cls.chosen), cls.dated(table))

    # the same, for the sources with in-game detail only
    @classmethod
    def detail(cls, table: Table) -> ColumnElement[bool]:
        kept = [s for s in cls.chosen if s in DETAIL_SOURCES]
        return and_(table.c.source.in_(kept), cls.dated(table))

    @classmethod
    def dated(cls, table: Table) -> ColumnElement[bool]:
        if cls.since is None or "started_at" not in table.c:
            return true()
        return table.c.started_at >= cls.since


# the rows of a query as dicts; the big reads come through here, and fetching all of them at once
# costs less than a Python call per row
def _dicts(conn: Connection, query: Executable) -> list[dict[str, Any]]:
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
    played = select(players.c.game, players.c.team, players.c.champion, players.c.name).where(
        players.c.champion.is_not(None), players.c.name.is_not(None), players.c.game.in_(ids)
    )
    return WindowGames(rows, drafted, list(conn.execute(played.order_by(players.c.started_at))))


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
    return _dicts(conn, query)


# the team rows of games with in-game detail: what every detail feature reads
@per_run
@cache
def detail_team_rows(conn: Connection, window: str) -> list[dict[str, Any]]:
    return [r for r in team_rows(conn, window) if r["detail"]]


# the team's own earliest take of each epic monster, by (game, team, kind): the time of its first
@per_run
@cache
def first_take_clocks(conn: Connection, window: str) -> dict[tuple[str, str, str], int]:
    takes = bs.objective_takes
    query = (
        select(takes.c.game, takes.c.team, takes.c.kind, func.min(takes.c.t))
        .join_from(takes, games, takes.c.game == games.c.game)
        .where(
            in_window(conn, window),
            Sources.of(games),
            Sources.of(takes),
            takes.c.kind.in_(("herald", "dragon", "grubs")),
            takes.c.t.is_not(None),
        )
        .group_by(takes.c.game, takes.c.team, takes.c.kind)
        .order_by(takes.c.game, takes.c.team, takes.c.kind)
    )
    return {(g, t, k): int(c) for g, t, k, c in conn.execute(query)}


# the team's first scuttle or grub kill of each game with the champion its jungler played:
# (champion, seconds) by (game, team)
@per_run
@cache
def jungle_first_clears(conn: Connection, window: str) -> dict[tuple[str, str], tuple[str, int]]:
    takes = bs.objective_takes
    first = (
        select(takes.c.game, takes.c.team, func.min(takes.c.t).label("t"))
        .where(takes.c.kind.in_(("scuttle", "grubs")), takes.c.t.is_not(None), Sources.of(takes))
        .group_by(takes.c.game, takes.c.team)
        .subquery()
    )
    query = (
        select(first.c.game, first.c.team, players.c.champion, first.c.t)
        .join_from(first, games, first.c.game == games.c.game)
        .join(
            players,
            and_(
                players.c.game == first.c.game,
                players.c.team == first.c.team,
                players.c.role == "jungle",
                players.c.champion.is_not(None),
            ),
        )
        .where(in_window(conn, window), Sources.of(games))
        .order_by(first.c.game, first.c.team, players.c.position)
    )
    out: dict[tuple[str, str], tuple[str, int]] = {}
    for game, team, champion, t in conn.execute(query):
        out.setdefault((game, team), (champion, int(t)))
    return out


type PlayerGame = tuple[str, str]  # game, player
type Purchase = tuple[int, str, str, str]  # seconds, item, Data Dragon id, "finished" or "boots"


# the rows of one per-player event table in the window's games, by (game, player)
def _of_players(
    conn: Connection,
    window: str,
    table: Table,
    columns: tuple[str, ...],
    *where: ColumnElement[bool],
) -> dict[PlayerGame, list[Any]]:
    query = (
        select(table.c.game, table.c.player, *(table.c[c] for c in columns))
        .join_from(table, games, table.c.game == games.c.game)
        .where(in_window(conn, window), Sources.of(games), Sources.of(table), *where)
        .order_by(table.c.game, table.c.player, *(table.c[c] for c in columns))
    )
    out: dict[PlayerGame, list[Any]] = defaultdict(list)
    for game, player, *values in conn.execute(query).fetchall():
        out[game, player].append(tuple(values))
    return out


# the finished items and boots a player bought, in the order he bought them
def purchases(conn: Connection, window: str) -> dict[PlayerGame, list[Purchase]]:
    trades = bs.item_trades
    where = (trades.c.kind == "bought", trades.c.item_kind.is_not(None), trades.c.t.is_not(None))
    return _of_players(conn, window, trades, ("t", "item", "item_id", "item_kind"), *where)


def runes_seen(conn: Connection, window: str) -> dict[PlayerGame, list[tuple[str]]]:
    held = bs.items_held
    return _of_players(conn, window, held, ("rune",), held.c.rune.is_not(None))


def ultimates_used(conn: Connection, window: str) -> dict[PlayerGame, list[tuple[int]]]:
    return _of_players(conn, window, bs.ultimates, ("t",))


# (level, seconds) of the levels asked for
def level_clocks(
    conn: Connection, window: str, levels: tuple[int, ...]
) -> dict[PlayerGame, list[tuple[int, int]]]:
    ups = bs.level_ups
    return _of_players(conn, window, ups, ("level", "t"), ups.c.level.in_(levels))


# the first inhibitor that fell in each game: (seconds, lane, the team that took it)
@per_run
@cache
def first_inhibitors(conn: Connection, window: str) -> dict[str, tuple[int, str, str]]:
    falls = bs.inhibitors
    query = (
        select(falls.c.game, falls.c.t, falls.c.lane, falls.c.team)
        .join_from(falls, games, falls.c.game == games.c.game)
        .where(in_window(conn, window), Sources.of(games), Sources.of(falls))
        .order_by(falls.c.game, falls.c.t, falls.c.lane)
    )
    out: dict[str, tuple[int, str, str]] = {}
    for game, t, lane, team in conn.execute(query).fetchall():
        out.setdefault(game, (int(t), lane, team))
    return out


# a team's takes of the kinds `vision_before` counts and its Control Ward placements, both by
# (game, team): takes as (kind, seconds), placements as (seconds, x, y) in its own view
@per_run
@cache
def vision_events(
    conn: Connection, window: str
) -> tuple[
    dict[tuple[str, str], list[tuple[str, int]]],
    dict[tuple[str, str], list[tuple[int, float, float]]],
]:
    takes, wards = bs.objective_takes, bs.control_wards
    where = (in_window(conn, window), Sources.of(games))
    found = (
        select(takes.c.game, takes.c.team, takes.c.kind, takes.c.t)
        .join_from(takes, games, takes.c.game == games.c.game)
        .where(*where, Sources.of(takes), takes.c.kind.in_(VISION_KINDS), takes.c.t.is_not(None))
        .order_by(takes.c.game, takes.c.team, takes.c.t, takes.c.kind)
    )
    placed = (
        select(wards.c.game, wards.c.team, wards.c.t, wards.c.spot_x, wards.c.spot_y)
        .join_from(wards, games, wards.c.game == games.c.game)
        .where(
            *where,
            Sources.of(wards),
            wards.c.kind == "placed",
            wards.c.spot_x.is_not(None),
            wards.c.t.is_not(None),
        )
        .order_by(wards.c.game, wards.c.team, wards.c.t)
    )
    out_takes: dict[tuple[str, str], list[tuple[str, int]]] = defaultdict(list)
    out_wards: dict[tuple[str, str], list[tuple[int, float, float]]] = defaultdict(list)
    for game, team, kind, t in conn.execute(found):
        out_takes[(game, team)].append((kind, int(t)))
    for game, team, t, x, y in conn.execute(placed):
        out_wards[(game, team)].append((int(t), x, y))
    return out_takes, out_wards


# a team's gold lead over the other team at each checkpoint minute (5 to 30), by (game, team)
@per_run
@cache
def gold_leads(conn: Connection, window: str) -> dict[tuple[str, str], dict[int, float]]:
    points = bs.team_checkpoints
    query = (
        select(points.c.game, points.c.team, points.c.minute, points.c.gold_lead)
        .join_from(points, games, points.c.game == games.c.game)
        .where(
            in_window(conn, window),
            Sources.of(games),
            Sources.of(points),
            points.c.gold_lead.is_not(None),
            points.c.minute.between(5, 30),
        )
        .order_by(points.c.game, points.c.team, points.c.minute)
    )
    out: dict[tuple[str, str], dict[int, float]] = {}
    for game, team, minute, lead in conn.execute(query):
        out.setdefault((game, team), {})[minute] = lead
    return out


@per_run
@cache
def player_rows(conn: Connection, window: str) -> list[dict[str, Any]]:
    columns = [c for c in players.c if c.name != "source"]
    red = (games.c.red == players.c.team).label("red")
    query = (
        select(
            *columns,
            *(games.c[c] for c in GAME_COLUMNS),
            games.c.game_number,
            games.c.minutes,
            red,
            players.c.source.in_(DETAIL_SOURCES).label("detail"),
        )
        .join_from(players, games, players.c.game == games.c.game)
        .where(in_window(conn, window), Sources.of(games))
        .order_by(players.c.started_at, players.c.game, players.c.team, players.c.player)
    )
    return _dicts(conn, query)


@per_run
@cache
def detail_player_rows(conn: Connection, window: str) -> list[dict[str, Any]]:
    return [r for r in player_rows(conn, window) if r["detail"]]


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
    return [{**r, "season": r["season"] or 0} for r in _dicts(conn, query)]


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
    def read(table: Table, *order: ColumnElement[Any]) -> list[dict[str, Any]]:
        cut = (
            Sources.of(table)
            if as_of is None
            else and_(Sources.of(table), table.c.started_at < as_of)
        )
        columns = [c for c in table.c if c.name != "source"]
        query = select(*columns).where(cut).order_by(*order)
        return _dicts(conn, query)

    # inside a game the players keep the roster file's order (ingest writes them so): two players
    # of a team can share a voted role, and the later one fills it
    return Seen(
        games=read(games, games.c.started_at, games.c.game_number, games.c.game),
        draft=read(draft, draft.c.game, draft.c.seq),
        players=read(players, players.c.started_at, players.c.game, players.c.position),
    )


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
    query = (
        select(players.c.game, players.c.started_at, players.c.name)
        .where(
            players.c.team == team,
            players.c.placeholder.is_not(True),
            players.c.name.is_not(None),
            Sources.of(players),
        )
        .order_by(players.c.started_at, players.c.game, players.c.name)
    )
    return list(conn.execute(query))


def game_events(conn: Connection) -> list[Row]:
    query = select(games.c.game, games.c.season, games.c.event, games.c.patch)
    return list(conn.execute(query.where(Sources.of(games))))


# the teams that played a game of the page leagues, and every team that played Cloud9; None when
# no page leagues are set (every team)
def page_teams(conn: Connection) -> set[str] | None:
    if not Sources.pages:
        return None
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
        select(bs.teams.c.team, bs.games.c.season, bs.games.c.event)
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


# League-wide picks and bans per league and patch. Reads every source, not `Sources.chosen`: plain
# counts of a league, no team (the licence's results and statistics, 4(b)).
def champion_presence(conn: Connection) -> list[dict[str, Any]]:
    where = and_(
        games.c.league.is_not(None),
        games.c.patch.is_not(None),
        draft.c.champion.is_not(None),
        Sources.dated(games),
    )
    join = games.join(draft, draft.c.game == games.c.game)
    played = (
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
            played.c.n.label("games"),
        )
        .select_from(join)
        .join(played, and_(played.c.league == games.c.league, played.c.patch == games.c.patch))
        .where(where)
        .group_by(games.c.league, games.c.patch, draft.c.champion, played.c.n)
        .order_by(games.c.league, games.c.patch, draft.c.champion)
    )
    return _dicts(conn, query)


def _index(
    view: ColumnElement[float], image: tuple[float, float], grid: int
) -> ColumnElement[float]:
    on_image = func.least(func.greatest(view * image[1] + image[0], 0.0), EDGE)
    return func.floor(on_image * grid)


# row 0 is the top of the image (y runs up in the game), column 0 the left: cell = row * grid + col
def cell_index(
    x: ColumnElement[float], y: ColumnElement[float], grid: int = GRID
) -> ColumnElement[int]:
    row = grid - 1 - _index(y, IMAGE_Y, grid)
    return cast(row * grid + _index(x, IMAGE_X, grid), Integer)


def _scope(team: str | None, leagues: list[str] | None) -> ColumnElement[bool]:
    if team is None and leagues is None:
        return true()
    return teams.c.team == team if leagues is None else games.c.league.in_(leagues)


# the spots of the window's games of 10:00 or longer, x, y, and the filters every count applies;
# `served` leaves out the games of the months the ward placements were undercounted
def _spots(
    conn: Connection,
    window: str,
    kind: MapKind,
    which: ColumnElement[bool],
    *,
    served: bool = False,
) -> tuple[Subquery, ColumnElement[float], ColumnElement[float], list[ColumnElement[bool]]]:
    day = cast(teams.c.started_at, Date)
    gap = not_(
        or_(
            teams.c.started_at.is_(None),
            day.between(date.fromisoformat(WARD_GAP[0]), date.fromisoformat(WARD_GAP[1])),
        )
    )
    spots = (
        select(
            teams.c.game, teams.c.team, teams.c.side, func.unnest(teams.c[COLUMNS[kind]]).label("s")
        )
        .join_from(teams, games, teams.c.game == games.c.game)
        .where(
            in_window(conn, window),
            Sources.of(games),
            Sources.detail(teams),
            teams.c.minutes >= MIN_MINUTES,
            which,
            gap if served and kind == MapKind.wards else true(),
        )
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


def _side(spots: Subquery) -> ColumnElement[int]:
    return case((spots.c.side == Side.red, 1), else_=0).label("side")


# one team's spots, or every team of `leagues` (then `team` is None)
def spot_counts(
    conn: Connection, window: str, kind: MapKind, team: str | None, leagues: list[str] | None
) -> SpotCounts:
    spots, x, y, where = _spots(conn, window, kind, _scope(team, leagues), served=True)
    cell = cell_index(x, y, GRIDS[kind]).label("cell")
    side = _side(spots)
    phase = _phase(func.struct_extract(spots.c.s, "t")).label("phase")
    query = (
        select(phase, cell, side, func.count())
        .where(*where)
        .group_by(phase, cell, side)
        .order_by(phase, cell, side)
    )
    return {(MapPhase(p), c, sd): n for p, c, sd, n in conn.execute(query)}


# every team-game's spots per (cell, side) over all windows, the evaluation's read of the maps
def game_spot_counts(
    conn: Connection, kind: MapKind
) -> dict[tuple[str, str], Counter[tuple[int, int]]]:
    spots, x, y, where = _spots(conn, ALL, kind, _scope(None, None), served=False)
    cell, side = cell_index(x, y, GRIDS[kind]).label("cell"), _side(spots)
    query = (
        select(spots.c.game, spots.c.team, cell, side, func.count())
        .where(*where)
        .group_by(spots.c.game, spots.c.team, cell, side)
        .order_by(spots.c.game, spots.c.team, cell, side)
    )
    out: dict[tuple[str, str], Counter[tuple[int, int]]] = defaultdict(Counter)
    for game, team, c, sd, n in conn.execute(query):
        out[game, team][c, sd] = n
    return out


class TeamSpots(NamedTuple):
    counts: SpotCounts  # spots per (phase, cell, side)
    per_minute: list[tuple[int, int, int]]  # (minute of the game, spots, games)
    per_phase: list[tuple[str, int]]  # (phase, games)


# `grouping(phase, cell, side, minute)` of each grouping set: the columns it leaves out are 1 bits
BY_CELL, BY_MINUTE, BY_PHASE = 0b0001, 0b1110, 0b0111


# One team's spots in one pass over its games: the counts per phase, cell and side, per minute
# (with its games) and the games per phase.
def team_spots(conn: Connection, window: str, kind: MapKind, team: str) -> TeamSpots:
    spots, x, y, where = _spots(conn, window, kind, _scope(team, None), served=True)
    t = func.struct_extract(spots.c.s, "t")
    phase, cell = _phase(t).label("phase"), cell_index(x, y, GRIDS[kind]).label("cell")
    side = _side(spots)
    minute = cast(func.floor(t / 60), Integer()).label("minute")
    query = (
        select(
            phase,
            cell,
            side,
            minute,
            func.count(),
            func.count(spots.c.game.distinct()),
            func.grouping(phase, cell, side, minute),
        )
        .where(*where)
        .group_by(func.grouping_sets(tuple_(phase, cell, side), minute, phase))
        .order_by(phase, cell, side, minute)
    )
    out = TeamSpots({}, [], [])
    for p, c, sd, m, spots_n, played, sets in conn.execute(query):
        if sets == BY_CELL:
            out.counts[MapPhase(p), c, sd] = spots_n
        elif sets == BY_MINUTE:
            out.per_minute.append((m, spots_n, played))
        elif sets == BY_PHASE:
            out.per_phase.append((p, played))
    return out
