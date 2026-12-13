from typing import TYPE_CHECKING

import pytest

from lol_draft.core.evidence import Rate
from lol_draft.export.leak.payload import GROUPS, payload
from lol_draft.schemas.catalog import ServedWindow, WindowEntry
from lol_draft.schemas.economy import GoldCurve
from lol_draft.schemas.maps import MapLayer

if TYPE_CHECKING:
    from pydantic import BaseModel

# the keys the scan's shape table reads, by the schema that serves them
READ: dict[type[BaseModel], set[str]] = {
    Rate: {"x", "n", "unit", "hidden"},
    GoldCurve: {"lead", "games", "wins", "losses"},
    MapLayer: {"rows", "grid"},
    WindowEntry: {"value", "games"},
    ServedWindow: {"value", "games"},
}
RULES = {"one_game_group", "hidden_with_counts", "unpaired_gold_split", "fine_grid", "thin_cell"}


@pytest.mark.parametrize("schema", READ, ids=lambda s: s.__name__)
def test_the_keys_the_scan_reads_exist_in_the_schema(schema: type[BaseModel]) -> None:
    assert READ[schema] <= set(schema.model_fields)


def test_the_scan_table_keeps_its_rules() -> None:
    assert {rule for _, _, rule in GROUPS} == RULES
    assert [name for name, _, _ in GROUPS] == [
        "rate",
        "hidden_rate",
        "games_count",
        "gold_curve",
        "gold_split",
        "map_grid",
        "map_cells",
    ]


def _rate(**kw: object) -> dict:
    return {"x": 0, "n": 8, "unit": "games", **kw}


@pytest.mark.parametrize(
    ("planted", "rule"),
    [
        (_rate(n=1), "one_game_group"),
        (_rate(n=3, hidden=True), "hidden_with_counts"),
        ({"value": "2026", "games": 1}, "one_game_group"),
        ({"lead": [1.0], "games": [1], "wins": [None], "losses": [None]}, "one_game_group"),
        ({"lead": [1.0], "games": [4], "wins": [1.0], "losses": [None]}, "unpaired_gold_split"),
        ({"rows": [[1, 8]], "grid": 40}, "fine_grid"),
        ({"rows": [[1, 7]], "grid": 20}, "thin_cell"),
    ],
)
def test_each_planted_leak_is_reported_where_it_sits(planted: dict, rule: str) -> None:
    tree = {"players": [{"champions": [{"games": planted}]}]}
    assert [(f.where, f.rule) for f in payload("answers", "a", tree) if f.rule == rule] == [
        ("a.players[0].champions[0].games", rule)
    ]


def test_a_forbidden_key_is_reported() -> None:
    found = payload("answers", "a", {"players": [{"game_id": 1}]})
    assert [(f.where, f.rule) for f in found] == [("a.players[0]", "forbidden_column")]
