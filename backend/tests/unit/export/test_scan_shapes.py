from typing import TYPE_CHECKING

import pytest

from lol_draft.export.leak.payload import GROUPS, payload
from lol_draft.schemas.maps import MapLayer

if TYPE_CHECKING:
    from pydantic import BaseModel

# the keys the scan's shape table reads, by the schema that serves them
READ: dict[type[BaseModel], set[str]] = {MapLayer: {"rows", "grid"}}
RULES = {"fine_grid"}


@pytest.mark.parametrize("schema", READ, ids=lambda s: s.__name__)
def test_the_keys_the_scan_reads_exist_in_the_schema(schema: type[BaseModel]) -> None:
    assert READ[schema] <= set(schema.model_fields)


def test_the_scan_table_keeps_its_rules() -> None:
    assert {rule for _, _, rule in GROUPS} == RULES
    assert [name for name, _, _ in GROUPS] == ["map_grid"]


def test_a_fine_grid_is_reported_where_it_sits() -> None:
    tree = {"maps": [{"cells": {"rows": [[1, 8]], "grid": 40}}]}
    assert [(f.where, f.rule) for f in payload("answers", "a", tree)] == [
        ("a.maps[0].cells", "fine_grid")
    ]


def test_a_forbidden_key_is_reported() -> None:
    found = payload("answers", "a", {"players": [{"game_id": 1}]})
    assert [(f.where, f.rule) for f in found] == [("a.players[0]", "forbidden_column")]


# `evidence` is the marker (repeats, history, ...); an evidence list is still a leak
def test_the_evidence_marker_is_not_an_evidence_list() -> None:
    assert payload("answers", "a", {"evidence": "history", "test": None}) == []
    found = payload("answers", "a", {"evidence": [["g", 1]]})
    assert [f.rule for f in found] == ["forbidden_column"]


def test_a_text_is_reported_at_the_key_or_index_that_holds_it() -> None:
    uuid = "de305d54-75b4-431b-adb2-eb6b9e546014"
    tree = {"a": [uuid, 3], "b": {"c": "2026-03-04", "d": 5, "e": uuid}}
    assert [(f.where, f.rule) for f in payload("answers", "k", tree)] == [
        ("k.a[0]", "grid_id"),
        ("k.b.e", "grid_id"),
    ]
