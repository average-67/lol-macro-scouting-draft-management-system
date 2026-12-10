import pytest
from sqlalchemy import create_engine, literal, select

from lol_draft.core.floor import GRID
from lol_draft.services.maps import IMAGE_X, IMAGE_Y, cell_index


def _cell(world_x: float, world_y: float) -> tuple[int, int]:
    # world point to map view (the inverse of the image offset and scale), then to its cell
    x = ((world_x + 120) / 14990 - IMAGE_X[0]) / IMAGE_X[1]
    y = ((world_y + 120) / 15100 - IMAGE_Y[0]) / IMAGE_Y[1]
    with create_engine("duckdb:///:memory:").connect() as conn:
        index = conn.execute(select(cell_index(literal(x), literal(y)))).scalar_one()
    return divmod(index, GRID)  # (row from the top, column from the left)


@pytest.mark.parametrize(
    ("point", "top", "left"),
    [
        ((0.0, 0.0), False, True),  # blue fountain: bottom-left
        ((14400.0, 14500.0), True, False),  # red fountain: top-right
        ((5000.0, 10400.0), True, True),  # Baron pit: upper-left half
        ((9800.0, 4400.0), False, False),  # Dragon pit: lower-right half
    ],
)
def test_world_points_land_on_the_image_cells(
    point: tuple[float, float], *, top: bool, left: bool
) -> None:
    row, col = _cell(*point)
    assert (row < GRID / 2) is top
    assert (col < GRID / 2) is left
    if point[0] == 0.0:
        assert (row, col) == (GRID - 1, 0)
