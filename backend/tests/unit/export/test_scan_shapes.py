from typing import TYPE_CHECKING

import pytest

from lol_draft.export.leak.payload import Known, payload
from lol_draft.schemas.maps import MapLayer

if TYPE_CHECKING:
    from pydantic import BaseModel

# the keys the scan's shape table reads, by the schema that serves them
READ: dict[type[BaseModel], set[str]] = {MapLayer: {"rows", "grid", "columns", "u", "v"}}


@pytest.mark.parametrize("schema", READ, ids=lambda s: s.__name__)
def test_the_keys_the_scan_reads_exist_in_the_schema(schema: type[BaseModel]) -> None:
    assert READ[schema] <= set(schema.model_fields)


def test_a_fine_grid_is_reported_where_it_sits() -> None:
    tree = {"maps": [{"cells": {"rows": [[1, 8]], "grid": 40}}]}
    assert [(f.where, f.rule) for f in payload("answers", "a", tree)] == [
        ("a.maps[0].cells", "fine_grid")
    ]


def test_a_forbidden_key_is_reported() -> None:
    found = payload("answers", "a", {"players": [{"game_id": 1}]})
    assert [(f.where, f.rule) for f in found] == [("a.players[0]", "forbidden_column")]


# no answer carries an `evidence` marker or list any more
def test_an_evidence_key_is_reported() -> None:
    found = payload("answers", "a", {"evidence": "history"})
    assert [f.rule for f in found] == ["forbidden_column"]
    found = payload("answers", "a", {"evidence": [["g", 1]]})
    assert [f.rule for f in found] == ["forbidden_column"]


def test_a_text_is_reported_at_the_key_or_index_that_holds_it() -> None:
    uuid = "de305d54-75b4-431b-adb2-eb6b9e546014"
    tree = {"a": [uuid, 3], "b": {"c": "2026-03-04", "d": 5, "e": uuid}}
    assert [(f.where, f.rule) for f in payload("answers", "k", tree)] == [
        ("k.a[0]", "grid_id"),
        ("k.b.e", "grid_id"),
    ]


def rules(value: object) -> list[str]:
    return [f.rule for f in payload("answers", "a", value)]


def test_a_raw_position_is_refused() -> None:
    assert rules({"x": 0.4, "spot_y": 0.6}) == ["forbidden_column"] * 2
    assert rules({"columns": ["killer_x", "count"], "rows": [[4250, 1]]}) == ["forbidden_column"]


@pytest.mark.parametrize(
    "change",
    [
        {"rows": [[25, 1]]},
        {"rows": [[-1, 1]]},
        {"rows": [[12.5, 1]]},
        {"u": [0.4321]},
        {"v": [0.55]},
        {"grid": 0},
        {"grid": 40},
        {"grid": None},
    ],
)
def test_a_place_off_the_layers_own_grid_is_found(change: dict[str, object]) -> None:
    layer = {"grid": 5, "columns": ["cell", "count"], "rows": [[7, 1]], "u": [0.5], "v": [0.3]}
    assert rules(layer) == []
    assert rules(layer | change) == ["fine_grid"]


def test_a_place_without_a_grid_is_found() -> None:
    assert rules({"cell": 7}) == ["fine_grid"]
    assert rules({"u": 0.5}) == ["fine_grid"]


def test_a_player_named_like_an_axis_passes() -> None:
    assert rules({"players": {"x": {"played": 3}, "v": {"played": 1}}}) == []


def test_a_count_of_series_is_allowed_and_a_series_id_is_not() -> None:
    assert rules({"series": {"count": 38, "total": 53}}) == []
    assert rules({"series": "s1"}) == ["forbidden_column"]
    assert rules({"series": 7}) == ["forbidden_column"]
    assert rules({"series": {"key": "2812345"}}) == ["grid_id"]


def test_a_public_name_that_equals_another_rows_id_passes() -> None:
    known = Known(ids={"369", "370"}, handles={"369"})
    found = payload("answers", "a", {"players": [{"name": "369"}, {"name": "370"}]}, known)
    assert [(f.where, f.rule) for f in found] == [("a.players[1].name", "grid_id")]
