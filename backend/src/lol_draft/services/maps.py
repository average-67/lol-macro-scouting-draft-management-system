from typing import TYPE_CHECKING

from sqlalchemy import Integer, case, cast, func, select

from lol_draft.core.floor import GRID, keep_cell
from lol_draft.dao.build_schema import games, teams
from lol_draft.schemas.enums import MapKind, Side
from lol_draft.schemas.maps import Frame, MapLayer, MapOut
from lol_draft.services.rows import MIN_MINUTES, in_window, team_rows

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, Connection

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


def layer(conn: Connection, window: str, kind: MapKind, which: ColumnElement[bool]) -> MapLayer:
    spots = (
        select(teams.c.side, func.unnest(teams.c[COLUMNS[kind]]).label("s"))
        .join_from(teams, games, teams.c.game == games.c.game)
        .where(in_window(conn, window), teams.c.minutes >= MIN_MINUTES, which)
        .subquery()
    )
    x, y = func.struct_extract(spots.c.s, "x"), func.struct_extract(spots.c.s, "y")
    cell = cell_index(x, y).label("cell")
    side = case((spots.c.side == Side.red, 1), else_=0).label("side")
    query = select(cell, side, func.count().label("count")).where(spots.c.s.is_not(None))
    if kind == MapKind.wards:  # a control ward that leaves the inventory in base was sold
        query = query.where(x + y > BASE)
    query = query.group_by(cell, side).order_by(cell, side)
    rows = [list(r) for r in conn.execute(query) if keep_cell(r[-1])]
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


def build(conn: Connection, team: str, window: str, kind: MapKind) -> MapOut | None:
    rows = team_rows(conn, window)
    leagues = {r["league"] for r in rows if r["team"] == team}
    if not leagues:
        return None
    return MapOut(
        team=layer(conn, window, kind, teams.c.team == team),
        league=layer(conn, window, kind, games.c.league.in_(leagues)),
        games=sum(r["team"] == team for r in rows),
        league_games=sum(r["league"] in leagues for r in rows),
        estimated=kind == MapKind.wards,
    )
