# The map spots: cells, phases and sides counted in SQL.

from collections import Counter, defaultdict
from datetime import date
from typing import TYPE_CHECKING, NamedTuple

from sqlalchemy import Date, Integer, case, cast, func, not_, or_, select, true, tuple_

from lol_draft.core.floor import GRID
from lol_draft.core.maps import (
    BASE,
    EDGE,
    GRIDS,
    IMAGE_X,
    IMAGE_Y,
    MIN_MINUTES,
    PHASES,
    WARD_GAP,
)
from lol_draft.core.windows import (
    ALL,
)
from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.build_reads.units import in_window
from lol_draft.dao.build_schema import games, teams
from lol_draft.schemas.enums import MapKind, MapPhase, Side

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, Connection, Subquery


COLUMNS = {MapKind.wards: "ward_spots", MapKind.kills: "kill_spots", MapKind.deaths: "death_spots"}


type SpotCounts = dict[tuple[MapPhase, int, int], int]  # (phase, cell, side) -> spots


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
