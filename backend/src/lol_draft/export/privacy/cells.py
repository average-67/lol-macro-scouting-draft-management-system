# Pure relations over the combo won rates and the cells of the answers; see `relations.py`.

from collections import defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.core.floor import RATE_KEYS
from lol_draft.core.part import parse_slice
from lol_draft.export.privacy.relations import SEASON, remainder, season_of

if TYPE_CHECKING:
    from collections.abc import Iterable, Iterator


# Combo won rates (draft_habits): each relation is a total and the disjoint parts under it, a
# shown total minus its shown parts must be 0 or 2+ games. Side slices repeat the window's cells.
LISTS = ("starts", "after_loss", "after_win")
STARTS = (("blue", True), ("blue", False), ("red", True), ("red", False))
SIDE_SETS = (("blue", "red"), ("blue",), ("red",))
type Cells = dict[tuple[str, str, str, bool], int]
type Totals = dict[tuple[str, tuple[str, ...]], int]


def combos(body: dict[str, Any], name: str) -> list[dict[str, Any]]:
    found = body.get(name) if name == "starts" else (body.get(name) or {}).get("combos")
    return found or []


def _shown(rate: object) -> int | None:
    return rate["n"] if isinstance(rate, dict) and not rate.get("hidden") else None


def _totals(slice_: str, body: dict[str, Any], won: str) -> dict[tuple[str, ...], int | None]:
    record = body.get("record") or {}
    kind, value = parse_slice(slice_)
    if won == "league_won":
        games = _shown(record.get("league_blue"))
        if kind == "side" or games is None:
            return {}
        return {("blue", "red"): 2 * games, ("blue",): games, ("red",): games}
    if kind == "side":
        return {(value,): _shown(record.get("games"))}
    return {
        sides: _shown(record.get("games" if len(sides) > 1 else sides[0])) for sides in SIDE_SETS
    }


def _combo_view(bodies: list[tuple[str, dict[str, Any]]], won: str) -> tuple[Cells, Totals]:
    cells: Cells = {}
    totals: Totals = {}
    for slice_, body in bodies:
        base = slice_ if parse_slice(slice_)[0] == "game" else ""
        # a side slice repeats the window's cells of its side and holds empty ones of the other
        for name in LISTS if parse_slice(slice_)[0] != "side" else ():
            for c in combos(body, name):
                if (n := _shown(c.get(won))) is not None:
                    cells[base, name, c["side"], c["first_pick"]] = n
        for sides, n in _totals(slice_, body, won).items():
            if n is not None:
                totals.setdefault((base, sides), n)
    return cells, totals


def _relations(cells: Cells, totals: Totals) -> Iterator[tuple[int | None, list[int]]]:
    for base in {k[0] for k in cells} | {k[0] for k in totals}:
        game1 = base == ""
        for sides in SIDE_SETS:
            starts = [cells.get((base, "starts", s, f), 0) for s, f in STARTS if s in sides]
            if any(starts):
                yield totals.get((base, sides)), starts
            after = [
                cells.get((base, n, s, f), 0) for n in LISTS[1:] for s, f in STARTS if s in sides
            ]
            # games 2+ follow a win or a loss; game 1 is its own slice
            if any(after):
                first = [totals.get(("game:1", sides), 0)] if game1 else []
                yield totals.get((base, sides)), after + first
        for s, f in STARTS:
            first = [cells.get(("game:1", "starts", s, f), 0)] if game1 else []
            yield (
                cells.get((base, "starts", s, f)),
                [cells.get((base, n, s, f), 0) for n in LISTS[1:]] + first,
            )
    for name in LISTS:
        for s, f in STARTS:
            parts = [
                n for (b, li, cs, cf), n in cells.items() if b and (li, cs, cf) == (name, s, f)
            ]
            yield cells.get(("", name, s, f)), parts


# bodies: (slice, draft_habits payload) of one team and window for "won", of every team in one
# window for "league_won" (the league cells are the same in each team's answers)
def combo_leak(bodies: list[tuple[str, dict[str, Any]]], won: str) -> bool:
    cells, totals = _combo_view(bodies, won)
    if any(remainder(total, parts) for total, parts in _relations(cells, totals)):
        return True
    return won == "league_won" and any(remainder(t, p) for t, p in _team_sums(bodies))


# the league's start over every team's own start in the same slice: one answer per team and slice
def _team_sums(bodies: list[tuple[str, dict[str, Any]]]) -> Iterator[tuple[int, list[int]]]:
    league: dict[tuple[str, str, str, bool], int] = {}
    teams: dict[tuple[str, str, str, bool], list[int]] = defaultdict(list)
    for slice_, body in bodies:
        for name in LISTS if parse_slice(slice_)[0] != "side" else ():
            for c in combos(body, name):
                key = (slice_, name, c["side"], c["first_pick"])
                if (n := _shown(c.get("league_won"))) is not None:
                    league.setdefault(key, n)
                if (n := _shown(c.get("won"))) is not None:
                    teams[key].append(n)
    for key, total in league.items():
        yield total, teams[key]


# Every shown rate of an answer by a path that names list items by their identity: text fields,
# the pick-order flag and the game number (not flags like `thin` or counts that differ by window).
# A `<name>_rate` is named by its own `<name>` champion. `previous` counts another window, so it is
# no part of this one.
type Cell = tuple[Any, Any]  # the container and the key that holds the rate
IDENTITY_FLAGS = {"first_pick"}
IDENTITY_NUMBERS = {"game_number", "number"}
IDENTITY_KEYS = IDENTITY_FLAGS | IDENTITY_NUMBERS


def _identity(item: dict[str, Any]) -> tuple[object, ...]:
    owned = {k.removesuffix("_rate") for k in item if k.endswith("_rate")}
    out = []
    for k, v in item.items():
        if k not in owned and (isinstance(v, str) or (k in IDENTITY_KEYS and type(v) is not dict)):
            out.append((k, v))
    return tuple(out)


def _cells(
    node: dict | list, path: tuple[object, ...] = ()
) -> list[tuple[tuple[object, ...], Cell]]:
    found: list[tuple[tuple[object, ...], Cell]] = []
    _collect(node, path, found)
    return found


# Walks the whole payload of every answer, so it appends to one list instead of chaining
# generators, tests the rate shape inline and looks at the name of a child only when it is a rate
# or holds one.
def _collect(
    node: dict | list, path: tuple[object, ...], found: list[tuple[tuple[object, ...], Cell]]
) -> None:
    if isinstance(node, list):
        _collect_list(node, path, found)
    else:
        _collect_dict(node, path, found)


def _collect_list(
    node: list, path: tuple[object, ...], found: list[tuple[tuple[object, ...], Cell]]
) -> None:
    if not (node and type(node[0]) is dict):
        return  # lists of numbers (map rows, curves) hold no rate: skip them whole
    for key, v in enumerate(node):
        kind = type(v)
        if kind is dict:
            if v.keys() >= RATE_KEYS:
                found.append(((*path, key), (node, key)))
            else:
                _collect(v, (*path, _identity(v)), found)
        elif kind is list:
            _collect(v, (*path, key), found)


def _collect_dict(
    node: dict, path: tuple[object, ...], found: list[tuple[tuple[object, ...], Cell]]
) -> None:
    for key, v in node.items():
        if key == "previous":
            continue
        kind = type(v)
        if kind is dict:
            rate = v.keys() >= RATE_KEYS
        elif kind is list:
            rate = False
        else:
            continue
        name: object = key
        if isinstance(key, str) and key.endswith("_rate"):
            name = (key, node.get(key.removesuffix("_rate")))
        if rate:
            found.append(((*path, name), (node, key)))
        else:
            _collect(v, (*path, name), found)


# a team's record games, compared with its head-to-head games against each opponent (one window)
RECORD = ("record", "games")
MEETINGS = ("head_to_head", "games")


def relations_of(
    rows: list[dict[str, Any]],
) -> list[tuple[int, list[int], list[tuple[object, ...]] | None]]:
    out: list[tuple[int, list[int], list[tuple[object, ...]] | None]] = [
        (i, children, None) for i, children in _slice_parts(rows)
    ]
    # n only: x counts wins of games the opponents differ in, a win left over is not a game
    met: dict[tuple[str, str], list[int]] = defaultdict(list)
    for j, r in enumerate(rows):
        if r["feature"] == "matchup" and r["opponent"] and not r["slice"]:
            met[r["team"], r["window"]].append(j)
    for i, r in enumerate(rows):
        children = met.get((r["team"], r["window"]))
        if children and r["feature"] == "draft_habits" and not r["opponent"] and not r["slice"]:
            out.append((i, children, [RECORD]))
    return out


# a season over its events (same slice), a window over its game and side slices; indexed once
def _slice_parts(rows: list[dict[str, Any]]) -> list[tuple[int, list[int]]]:
    seasons: dict[tuple[str, ...], list[int]] = defaultdict(
        list
    )  # (feature, team, opp, slice, year)
    slices: dict[tuple[str, ...], list[int]] = defaultdict(
        list
    )  # (feature, team, opp, window, kind)
    for j, r in enumerate(rows):
        feature, team, opp, window, slice_ = (
            str(r[k]) for k in ("feature", "team", "opponent", "window", "slice")
        )
        if not SEASON.match(window) and (year := season_of(window)):
            seasons[feature, team, opp, slice_, year].append(j)
        if kind := parse_slice(slice_)[0]:
            slices[feature, team, opp, window, kind].append(j)
    out = []
    for i, r in enumerate(rows):
        feature, team, opp, window, slice_ = (
            str(r[k]) for k in ("feature", "team", "opponent", "window", "slice")
        )
        if SEASON.match(window):
            out.append((i, seasons[feature, team, opp, slice_, window]))
        if not slice_ and not opp:
            out += [(i, slices[feature, team, opp, window, kind]) for kind in ("game", "side")]
    return [(i, children) for i, children in out if children]


# Each answer's shown cells, read only when a relation asks for them: most answers are in none,
# and walking every payload costs most of the cell check.
class Shown(dict[int, dict[tuple[object, ...], Cell]]):
    def __init__(self, rows: list[dict[str, Any]]) -> None:
        super().__init__()
        self.rows = rows

    def __missing__(self, i: int) -> dict[tuple[object, ...], Cell]:
        r = self.rows[i]
        found = _cells(r["payload"]) if isinstance(r["payload"], dict) else ()
        shown = {k: c for k, c in found if not c[0][c[1]].get("hidden")}
        if r["feature"] == "matchup" and (meetings := shown.get(MEETINGS)):
            shown[RECORD] = meetings  # the relation to the team's record reads it under its path
        self[i] = shown
        return shown


# the parent's shown cells (only `paths`, when given) whose x or n minus the same cell in the
# children is exactly one game; a child where it is hidden or missing counts 0
def leaking(
    cells: Shown,
    parent: int,
    children: list[int],
    paths: list[tuple[object, ...]] | None = None,
    fields: tuple[str, ...] = ("x", "n"),
) -> list[tuple[tuple[object, ...], str]]:
    sums: dict[tuple[object, ...], list[int]] = defaultdict(lambda: [0, 0])
    for j in children:
        for path, (box, key) in _items(cells[j], paths):
            sums[path][0] += box[key]["x"]
            sums[path][1] += box[key]["n"]
    return [
        (path, "x" if "x" in fields and box[key]["x"] - sums[path][0] == 1 else "n")
        for path, (box, key) in _items(cells[parent], paths)
        if ("x" in fields and box[key]["x"] - sums[path][0] == 1)
        or box[key]["n"] - sums[path][1] == 1
    ]


def value_of(cell: Cell, field: str) -> int:
    return cell[0][cell[1]][field]


def _items(
    cells: dict[tuple[object, ...], Cell], paths: list[tuple[object, ...]] | None
) -> Iterable[tuple[tuple[object, ...], Cell]]:
    return cells.items() if paths is None else [(p, cells[p]) for p in paths if p in cells]


def fields_of(only: list[tuple[object, ...]] | None) -> tuple[str, ...]:
    return ("n",) if only == [RECORD] else ("x", "n")


# The leaking cells of the stored answers as (row index, cell).
def cell_leaks(rows: list[dict[str, Any]]) -> list[tuple[int, Cell]]:
    cells = Shown(rows)
    return [
        (i, cells[i][path])
        for i, children, only in relations_of(rows)
        for path, _ in leaking(cells, i, children, only, fields_of(only))
    ]
