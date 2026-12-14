# Findings never contain leaked values because the CLI logs them (docs/decisions.md, section 2).

import re
from collections.abc import Callable
from dataclasses import dataclass
from dataclasses import field as dc_field

from lol_draft.core.floor import FORBIDDEN_COLUMNS, GRID, MIN_GAMES, is_rate, keep_cell
from lol_draft.export.privacy.relations import SEASON, is_one_game

# payload keys that name one game, series or moment, beyond the forbidden columns
FORBIDDEN_KEYS = FORBIDDEN_COLUMNS | {"round", "t", "evidence", "game", "series"}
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
    out = []
    if isinstance(value, dict):
        out += [Finding(table, at, rule) for rule in _groups(value)]
        for key, v in value.items():
            name = str(key).split(":")[0]
            if name in FORBIDDEN_KEYS:
                out.append(Finding(table, at, "forbidden_column"))
            if rule := text_verdict(name, known):
                out.append(Finding(table, at, rule))
            out += payload(table, at if rule else f"{at}.{key}", v, known)
    elif isinstance(value, list):
        for i, v in enumerate(value):
            out += payload(table, f"{at}[{i}]", v, known)
    elif isinstance(value, str) and (rule := text_verdict(value, known)):
        out.append(Finding(table, at, rule))
    return out


def _hidden_with_counts(v: dict) -> bool:
    return v.get("hidden") is True and bool(v.get("x") or v.get("n"))


def _small_games(v: dict) -> bool:
    games = v.get("games")
    return is_one_game(games) or (
        isinstance(v.get("value"), str) and isinstance(games, int) and games < MIN_GAMES
    )


def _gold_split_unpaired(v: dict) -> bool:
    return {"lead", "wins", "losses"} <= v.keys() and [w is None for w in v["wins"]] != [
        loss is None for loss in v["losses"]
    ]


def _fine_grid(v: dict) -> bool:
    return {"rows", "grid"} <= v.keys() and v["grid"] > GRID


def _thin_cell(v: dict) -> bool:
    return {"rows", "grid"} <= v.keys() and any(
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
