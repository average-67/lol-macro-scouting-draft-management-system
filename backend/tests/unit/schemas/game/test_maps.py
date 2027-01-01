import pytest
from pydantic import ValidationError

from lol_draft.schemas.game.maps import Frame, MapLayer


def test_map_layer_valid() -> None:
    layer = MapLayer(
        grid=100, frame=Frame(grid=100), columns=["cell", "count"], rows=[[9999, 1]], names={}
    )
    assert layer.rows == [[9999, 1]]


def test_map_layer_cell_bounds() -> None:
    with pytest.raises(ValidationError):
        MapLayer(
            grid=100, frame=Frame(grid=100), columns=["cell", "count"], rows=[[10000, 1]], names={}
        )


def test_map_layer_row_length() -> None:
    with pytest.raises(ValidationError):
        MapLayer(grid=100, frame=Frame(grid=100), columns=["cell", "count"], rows=[[1]], names={})


def test_map_layer_frame() -> None:
    layer = MapLayer(
        grid=20, frame=Frame(grid=20), columns=["cell", "count"], rows=[[399, 1]], names={}
    )
    assert layer.frame.model_dump() == {"image": "ddragon:map11", "grid": 20, "origin": "top-left"}
