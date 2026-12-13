from collections import Counter
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import Integer, case, cast, func, select

from lol_draft.core.floor import GRID, MIN_CELL, keep_cell, keep_group
from lol_draft.dao.build_schema import games, teams
from lol_draft.schemas.enums import MapKind, MapPhase, Side
from lol_draft.schemas.maps import Frame, MapLayer, MapOut, MinuteCount, PhaseEntry
from lol_draft.services.reads import per_run
from lol_draft.services.rows import MIN_MINUTES, in_window, team_rows

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, Connection, Subquery

COLUMNS = {MapKind.wards: "ward_spots", MapKind.kills: "kill_spots", MapKind.deaths: "death_spots"}
SIDES = [s.value for s in Side]
BASE = 0.2  # x + y below this: the own base corner of the map view
# Cells are counted on the Data Dragon map image, which spans Riot units -120 to 14870 (x) and
# -120 to 14980 (y). The view's 0 and 1 are the two fountain starts, (499, 386) and
# (14445, 14316) in every feed, so a view length maps to the image by offset + scale.
IMAGE_X = (619 / 14990, 13946 / 14990)
IMAGE_Y = (506 / 15100, 13930 / 15100)
EDGE = 1 - 1e-9


def _index(view: ColumnElement[float], image: tuple[float, float]) -> ColumnElement[float]:
    on_image = func.least(func.greatest(view * image[1] + image[0], 0.0), EDGE)
    return func.floor(on_image * GRID)


# row 0 is the top of the image (y runs up in the game), column 0 the left: cell = row * GRID + col
def cell_index(x: ColumnElement[float], y: ColumnElement[float]) -> ColumnElement[int]:
    row = GRID - 1 - _index(y, IMAGE_Y)
    return cast(row * GRID + _index(x, IMAGE_X), Integer)


# laning 0:00-14:00, mid 14:00-25:00, late 25:00 on, in game seconds (doc audit 2026-12-12, 10)
PHASES: dict[MapPhase, tuple[int, int | None]] = {
    MapPhase.laning: (0, 840),
    MapPhase.mid: (840, 1500),
    MapPhase.late: (1500, None),
}


def phase_of(t: int) -> MapPhase:
    return next(p for p, (_, end) in PHASES.items() if end is None or t < end)


type Counts = dict[tuple[MapPhase, int, int], int]  # (phase, cell, side) -> spots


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


def _counts(conn: Connection, window: str, kind: MapKind, which: ColumnElement[bool]) -> Counts:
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


# Kept cells per phase and for the whole game. A whole-game cell minus its kept phase cells must
# not leave 1-7 spots (a hidden phase cell told by subtraction): the smallest kept phase cell
# hides until the rest is 0 or 8+.
def _kept(counts: Counts) -> dict[MapPhase | None, dict[tuple[int, int], int]]:
    whole: Counter[tuple[int, int]] = Counter()
    for (_, cell, side), n in counts.items():
        whole[cell, side] += n
    out: dict[MapPhase | None, dict[tuple[int, int], int]] = {
        None: {k: n for k, n in whole.items() if keep_cell(n)}
    }
    for p in PHASES:
        out[p] = {(c, sd): n for (q, c, sd), n in counts.items() if q == p and keep_cell(n)}
    for key, n in out[None].items():
        shown = [p for p in PHASES if key in out[p]]
        while shown and 0 < n - sum(out[p][key] for p in shown) < MIN_CELL:
            smallest = min(shown, key=lambda p: out[p][key])
            del out[smallest][key]
            shown.remove(smallest)
    return out


def _layer(cells: dict[tuple[int, int], int]) -> MapLayer:
    rows = [[c, sd, n] for (c, sd), n in sorted(cells.items())]
    cols, rows_ = [r[0] % GRID for r in rows], [r[0] // GRID for r in rows]
    return MapLayer(
        u=[(c + 0.5) / GRID for c in cols],
        v=[(r + 0.5) / GRID for r in rows_],
        grid=GRID,
        frame=Frame(grid=GRID),
        columns=["cell", "side", "count"],
        rows=rows,
        names={"side": SIDES},
    )


def layers(
    conn: Connection, window: str, kind: MapKind, which: ColumnElement[bool]
) -> dict[MapPhase | None, MapLayer]:
    return {p: _layer(cells) for p, cells in _kept(_counts(conn, window, kind, which)).items()}


# every team of the same leagues shares this league view of the window
@per_run
@cache
def league_layers(
    conn: Connection, window: str, kind: MapKind, leagues: frozenset[str]
) -> dict[MapPhase | None, MapLayer]:
    return layers(conn, window, kind, games.c.league.in_(sorted(leagues)))


def layer(conn: Connection, window: str, kind: MapKind, which: ColumnElement[bool]) -> MapLayer:
    return layers(conn, window, kind, which)[None]


# the team's spots per minute of the game, a minute only from 2+ games; the phases with spots from
# 2+ games (their game counts stay unpublished: the window's games minus them could be one game)
def _minutes(
    conn: Connection, window: str, kind: MapKind, which: ColumnElement[bool]
) -> tuple[list[MinuteCount], dict[MapPhase, int]]:
    spots, _, _, where = _spots(conn, window, kind, which)
    t = func.struct_extract(spots.c.s, "t")
    minute = cast(func.floor(t / 60), Integer()).label("minute")
    per_minute = (
        select(minute, func.count(), func.count(spots.c.game.distinct()))
        .where(*where)
        .group_by(minute)
        .order_by(minute)
    )
    minutes = [
        MinuteCount(minute=m, spots=n) for m, n, g in conn.execute(per_minute) if keep_group(g)
    ]
    phase = _phase(t).label("phase")
    per_phase = select(phase, func.count(spots.c.game.distinct())).where(*where).group_by(phase)
    played = {MapPhase(p): g for p, g in conn.execute(per_phase) if keep_group(g)}
    return minutes, played


def build_phases(
    conn: Connection, team: str, window: str, kind: MapKind
) -> dict[MapPhase | None, MapOut] | None:
    rows = team_rows(conn, window)
    leagues = {r["league"] for r in rows if r["team"] == team}
    if not leagues:
        return None
    mine = teams.c.team == team
    own = layers(conn, window, kind, mine)
    league = league_layers(conn, window, kind, frozenset(leagues))
    minutes, played = _minutes(conn, window, kind, mine)
    for p in PHASES:
        if p not in played:  # a phase of one game shows nothing
            own[p] = _layer({})
    phases = [
        PhaseEntry(
            phase=p,
            from_s=start,
            to_s=end,
            spots=sum(m.spots for m in minutes if phase_of(m.minute * 60) == p),
            cells_kept=len(own[p].rows),
        )
        for p, (start, end) in PHASES.items()
    ]
    return {
        p: MapOut(
            team=own[p],
            league=league[p],
            games=sum(r["team"] == team for r in rows),
            league_games=sum(r["league"] in leagues for r in rows),
            estimated=kind == MapKind.wards,
            phases=phases,
            minutes=minutes,
        )
        for p in own
    }


def build(conn: Connection, team: str, window: str, kind: MapKind) -> MapOut | None:
    found = build_phases(conn, team, window, kind)
    return found[None] if found else None
