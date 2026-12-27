# Findings never contain leaked values because the CLI logs them (docs/decisions.md, "Data rules").

import re
from dataclasses import dataclass
from dataclasses import field as dc_field
from typing import TYPE_CHECKING

from lol_draft.core.floor import FORBIDDEN_COLUMNS, GRID

if TYPE_CHECKING:
    from collections.abc import Iterable

# payload keys that carry an ID, beyond the forbidden columns; `series` as an object is a count of
# series (`TeamEntry.series`), and what it holds is walked like any other value
FORBIDDEN_KEYS = FORBIDDEN_COLUMNS | {"round", "t", "evidence", "game", "series"}
# the build tables' position columns: no answer holds one. An object under such a name is not a
# coordinate (answers key some objects by player handle)
AXES = ("x", "y")
POSITION_KEYS = frozenset(
    {*AXES, *(f"{who}_{axis}" for who in ("spot", "killer", "victim") for axis in AXES)}
)
# the only places an answer may hold: cells of a map layer's grid, and their centres
PLACE_KEYS = frozenset({"cell", "u", "v"})
LAYER_KEYS = PLACE_KEYS | {"grid", "columns"}
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.IGNORECASE)
NUMBER = re.compile(r"^\d{3,}$")
SEASON = re.compile(r"^20\d\d$")  # a season is a year, not an ID


@dataclass(frozen=True)
class Finding:
    table: str
    where: str
    rule: str


@dataclass(frozen=True)
class Known:
    ids: set[str]  # every GRID ID in the build tables
    handles: set[str]  # public player and team names; some are all digits ("113")
    verdicts: dict[str, str | None] = dc_field(default_factory=dict, repr=False, compare=False)


NOTHING = Known(ids=set(), handles=set())


# the same keys and labels repeat across a million answer cells: each text is judged once
def text_verdict(value: str, known: Known) -> str | None:
    if value not in known.verdicts:
        known.verdicts[value] = _judged(value, known)
    return known.verdicts[value]


# a public name can equal another row's ID (the player "369" and team 369); a leak of IDs would
# bring other IDs with it
def _judged(value: str, known: Known) -> str | None:
    if UUID.search(value):
        return "grid_id"
    if value in known.handles:
        return None
    if value in known.ids or (NUMBER.match(value) and not SEASON.match(value)):
        return "grid_id"
    return None


# a key that is itself an ID is reported at its parent, so a finding never carries it
def payload(table: str, at: str, value: object, known: Known = NOTHING) -> list[Finding]:
    out: list[Finding] = []
    if isinstance(value, dict | list):
        _walk(table, at, value, known, out)
    elif isinstance(value, str) and (rule := text_verdict(value, known)):
        out.append(Finding(table, at, rule))
    return out


# The walk visits answers of a million cells: it recurses into dicts and lists only, judges a text
# where it sits and builds a path only for a child that holds something. Numbers and flags cost
# nothing.
def _walk(table: str, at: str, value: dict | list, known: Known, out: list[Finding]) -> None:
    if isinstance(value, list):
        for i, v in enumerate(value):
            kind = type(v)
            if kind is dict or kind is list:
                _walk(table, f"{at}[{i}]", v, known, out)
            elif kind is str and (rule := text_verdict(v, known)):
                out.append(Finding(table, f"{at}[{i}]", rule))
        return
    out += [Finding(table, at, rule) for rule in _groups(value)]
    for key, v in value.items():
        name = key.split(":")[0] if ":" in key else key
        if (name in FORBIDDEN_KEYS and not (name == "series" and type(v) is dict)) or (
            name in POSITION_KEYS and v is not None and type(v) is not dict
        ):
            out.append(Finding(table, at, "forbidden_column"))
        named = text_verdict(name, known)
        if named:
            out.append(Finding(table, at, named))
        kind = type(v)
        if kind is dict or kind is list:
            _walk(table, at if named else f"{at}.{key}", v, known, out)
        elif kind is str and (rule := text_verdict(v, known)):
            out.append(Finding(table, at if named else f"{at}.{key}", rule))


# The scan reads the stored JSON by shape, not through the schemas, so it stays an independent
# check; tests/unit/export/test_scan_shapes.py fails when a schema renames a key read here.
def _groups(v: dict) -> list[str]:
    if LAYER_KEYS.isdisjoint(v):
        return []
    columns = v.get("columns") or []
    out = [] if POSITION_KEYS.isdisjoint(columns) else ["forbidden_column"]
    places = [k for k in PLACE_KEYS & v.keys() if type(v[k]) is not dict]
    if ("grid" in v or "cell" in columns or places) and not _on_grid(v, columns):
        out.append("fine_grid")
    return out


# a layer's cells and centres all sit on its own grid, which is no finer than the limit
def _on_grid(v: dict, columns: list) -> bool:
    grid = v.get("grid")
    if type(grid) is not int or not 0 < grid <= GRID or "cell" in v:
        return False
    if "cell" in columns:
        at = columns.index("cell")
        if not _within(range(grid * grid), [row[at] for row in v.get("rows", ())]):
            return False
    centres = [(i + 0.5) / grid for i in range(grid)]
    return all(_within(centres, v[k]) for k in ("u", "v") if k in v)


def _within(allowed: Iterable[float], found: object) -> bool:
    return isinstance(found, list) and frozenset(allowed).issuperset(found)
