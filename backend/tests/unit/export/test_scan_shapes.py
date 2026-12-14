from typing import TYPE_CHECKING

import pytest

from lol_draft.core.evidence import Rate
from lol_draft.export.leak.payload import GROUPS, payload
from lol_draft.schemas.catalog import ServedWindow, WindowEntry
from lol_draft.schemas.economy import GoldCurve, RoleLane
from lol_draft.schemas.maps import MapLayer

if TYPE_CHECKING:
    from pydantic import BaseModel

# the keys the scan's shape table reads, by the schema that serves them
READ: dict[type[BaseModel], set[str]] = {
    Rate: {"x", "n", "unit", "hidden"},
    GoldCurve: {"lead", "games", "wins", "losses"},
    RoleLane: {"role", "gd15", "games"},
    MapLayer: {"rows", "grid"},
    WindowEntry: {"value", "played"},
    ServedWindow: {"value", "played"},
}
RULES = {"one_game_group", "hidden_with_counts", "unpaired_gold_split", "fine_grid", "thin_cell"}


@pytest.mark.parametrize("schema", READ, ids=lambda s: s.__name__)
def test_the_keys_the_scan_reads_exist_in_the_schema(schema: type[BaseModel]) -> None:
    assert READ[schema] <= set(schema.model_fields)


ORDER = ["rate", "hidden_rate", "games_count", "gold_curve", "gold_split", "map_grid", "map_cells"]


def test_the_scan_table_keeps_its_rules() -> None:
    assert {rule for _, _, rule in GROUPS} == RULES
    assert [name for name, _, _ in GROUPS] == ORDER


def _rate(**kw: object) -> dict:
    return {"x": 0, "n": 8, "unit": "games", **kw}


@pytest.mark.parametrize(
    ("name", "planted"),
    [
        ("rate", _rate(n=1)),
        ("hidden_rate", _rate(n=3, hidden=True)),
        ("games_count", {"value": "2026", "played": 1}),
        ("gold_curve", {"lead": [1.0], "games": [1], "wins": [None], "losses": [None]}),
        ("gold_split", {"lead": [1.0], "games": [4], "wins": [1.0], "losses": [None]}),
        ("map_grid", {"rows": [[1, 8]], "grid": 40}),
        ("map_cells", {"rows": [[1, 7]], "grid": 20}),
    ],
)
def test_each_planted_leak_is_reported_where_it_sits(name: str, planted: dict) -> None:
    rule = next(r for n, _, r in GROUPS if n == name)
    tree = {"players": [{"champions": [{"played": planted}]}]}
    assert [(f.where, f.rule) for f in payload("answers", "a", tree) if f.rule == rule] == [
        ("a.players[0].champions[0].played", rule)
    ]


def test_a_one_game_role_lane_is_reported_even_when_its_value_is_null() -> None:
    found = payload("answers", "a", {"roles": [{"role": "top", "gd15": None, "games": 1}]})

    assert [(f.where, f.rule) for f in found] == [("a.roles[0]", "one_game_group")]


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
    tree = {"a": [uuid, 3], "b": {"c": "2026-03-04", "d": 5}}
    assert [(f.where, f.rule) for f in payload("answers", "k", tree)] == [
        ("k.a[0]", "grid_id"),
        ("k.b.c", "date"),
    ]
