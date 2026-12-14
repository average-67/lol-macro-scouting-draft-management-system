# Findings never contain leaked values because the CLI logs them (docs/decisions.md, section 2).

import re
from collections.abc import Callable
from dataclasses import dataclass
from dataclasses import field as dc_field

from lol_draft.core.evidence import Evidence
from lol_draft.core.floor import FORBIDDEN_COLUMNS, GRID, MIN_GAMES, is_rate, keep_cell
from lol_draft.export.privacy.relations import SEASON, is_one_game

# payload keys that name one game, series or moment, beyond the forbidden columns
FORBIDDEN_KEYS = FORBIDDEN_COLUMNS | {"round", "t", "evidence", "game", "series"}
EVIDENCE = tuple(Evidence)  # a plain `evidence` marker is allowed, an evidence list is not
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.IGNORECASE)
NUMBER = re.compile(r"^\d{3,}$")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}")


@dataclass(frozen=True)
class Finding:
    table: str
    where: str
    rule: str


@dataclass(frozen=True)
class Known:
    ids: set[str]  # every GRID ID in the build tables
    handles: set[str]  # public player handles; some are all digits ("113")
    verdicts: dict[str, str | None] = dc_field(default_factory=dict, repr=False, compare=False)


NOTHING = Known(ids=set(), handles=set())


# the same keys and labels repeat across a million answer cells: each text is judged once
def text_verdict(value: str, known: Known) -> str | None:
    if value not in known.verdicts:
        known.verdicts[value] = _judged(value, known)
    return known.verdicts[value]


def _judged(value: str, known: Known) -> str | None:
    if value in known.ids or UUID.search(value):
        return "grid_id"
    if NUMBER.match(value) and not SEASON.match(value) and value not in known.handles:
        return "grid_id"
    if DATE.match(value):
        return "date"
    return None


# a key that is itself an ID or a date is reported at its parent, so a finding never carries it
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
        if name in FORBIDDEN_KEYS and not (name == "evidence" and v in EVIDENCE):
            out.append(Finding(table, at, "forbidden_column"))
        named = text_verdict(name, known)
        if named:
            out.append(Finding(table, at, named))
        kind = type(v)
        if kind is dict or kind is list:
            _walk(table, at if named else f"{at}.{key}", v, known, out)
        elif kind is str and (rule := text_verdict(v, known)):
            out.append(Finding(table, at if named else f"{at}.{key}", rule))


def _hidden_with_counts(v: dict) -> bool:
    return v.get("hidden") is True and bool(v.get("x") or v.get("n"))


def _small_games(v: dict) -> bool:
    played = v.get("played")
    return (
        is_one_game(played)
        or is_one_game(v.get("games"))
        or (isinstance(v.get("value"), str) and isinstance(played, int) and played < MIN_GAMES)
    )


GOLD_SPLIT = frozenset({"lead", "wins", "losses"})
MAP_LAYER = frozenset({"rows", "grid"})


def _gold_split_unpaired(v: dict) -> bool:
    return v.keys() >= GOLD_SPLIT and [w is None for w in v["wins"]] != [
        loss is None for loss in v["losses"]
    ]


def _fine_grid(v: dict) -> bool:
    return v.keys() >= MAP_LAYER and v["grid"] > GRID


def _thin_cell(v: dict) -> bool:
    return v.keys() >= MAP_LAYER and any(
        not keep_cell(r[-1]) for r in [*v["rows"], *v.get("league", [])]
    )


# The scan reads the stored JSON by shape, not through the schemas, so it stays an independent
# check; tests/unit/export/test_scan_shapes.py fails when a schema renames a key read here. Each
# row is (name, test, rule) and the rows run in this order.
type Group = tuple[str, Callable[[dict], bool], str]
GROUPS: tuple[Group, ...] = (
    ("rate", lambda v: is_rate(v) and is_one_game(v["n"]), "one_game_group"),
    ("hidden_rate", _hidden_with_counts, "hidden_with_counts"),
    ("games_count", _small_games, "one_game_group"),
    (
        "gold_curve",
        lambda v: "lead" in v and any(is_one_game(g) for g in v.get("games") or []),
        "one_game_group",
    ),
    ("gold_split", _gold_split_unpaired, "unpaired_gold_split"),
    ("map_grid", _fine_grid, "fine_grid"),
    ("map_cells", _thin_cell, "thin_cell"),
)


def _groups(v: dict) -> list[str]:
    return [rule for _, test, rule in GROUPS if test(v)]
