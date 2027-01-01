from typing import TYPE_CHECKING

import pytest
from sqlalchemy import literal, select

from lol_draft.core.maps import GRIDS, IMAGE_X, IMAGE_Y
from lol_draft.dao.reads.spots import cell_index
from lol_draft.dao.store import connect
from lol_draft.schemas.enums import MapKind
from lol_draft.schemas.game.maps import Frame, MapLayer

if TYPE_CHECKING:
    from collections.abc import Iterator

    from sqlalchemy import Engine

GRID = GRIDS[MapKind.wards]


@pytest.fixture(scope="module")
def engine(postgres: str) -> Iterator[Engine]:
    found = connect(postgres)
    yield found
    found.dispose()


def _cell(engine: Engine, world_x: float, world_y: float) -> tuple[int, int]:
    x = ((world_x + 120) / 14990 - IMAGE_X[0]) / IMAGE_X[1]
    y = 1 - ((world_y + 120) / 15100 - IMAGE_Y[0]) / IMAGE_Y[1]
    with engine.connect() as conn:
        index = conn.execute(select(cell_index(literal(x), literal(y), GRID))).scalar_one()
    return divmod(index, GRID)


@pytest.mark.parametrize(
    ("point", "top", "left"),
    [
        ((0.0, 0.0), False, True),
        ((14400.0, 14500.0), True, False),
        ((5000.0, 10400.0), True, True),
        ((9800.0, 4400.0), False, False),
    ],
)
def test_world_points_land_on_the_image_cells(
    engine: Engine, point: tuple[float, float], *, top: bool, left: bool
) -> None:
    row, col = _cell(engine, *point)
    assert (row < GRID / 2) is top
    assert (col < GRID / 2) is left
    if point[0] == 0.0:
        assert (row, col) == (GRID - 1, 0)


def test_layer_centres_for_the_fountains(engine: Engine) -> None:
    blue = _cell(engine, 0.0, 0.0)
    red = _cell(engine, 14400.0, 14500.0)
    layer = MapLayer(
        grid=GRID,
        frame=Frame(grid=GRID),
        columns=["cell", "count"],
        rows=[[blue[0] * GRID + blue[1], 9], [red[0] * GRID + red[1], 9]],
        names={},
        u=[(blue[1] + 0.5) / GRID, (red[1] + 0.5) / GRID],
        v=[(blue[0] + 0.5) / GRID, (red[0] + 0.5) / GRID],
    )
    assert layer.u[0] < 0.1
    assert layer.v[0] > 0.9
    assert layer.u[1] > 0.9
    assert layer.v[1] < 0.1
