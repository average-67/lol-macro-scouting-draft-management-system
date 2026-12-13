from collections import defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.core.floor import is_rate
from lol_draft.export.leak.payload import SEASON, Finding, season_of

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Iterator


# Every shown rate of an answer by a path that names list items by their identity: text fields,
# the pick-order flag and the game number (not flags like `thin` or counts that differ by window).
# A `<name>_rate` is named by its own `<name>` champion. `previous` counts another window, so it is
# no part of this one.
type Cell = tuple[Any, Any]  # the container and the key that holds the rate
IDENTITY_FLAGS = {"first_pick"}
IDENTITY_NUMBERS = {"game_number", "number"}


def _identity(item: dict[str, Any]) -> tuple[object, ...]:
    owned = {k.removesuffix("_rate") for k in item if k.endswith("_rate")}
    return tuple(
        (k, v)
        for k, v in item.items()
        if k not in owned
        and (
            isinstance(v, str)
            or (k in IDENTITY_FLAGS | IDENTITY_NUMBERS and not isinstance(v, dict))
        )
    )


def _cells(
    node: dict | list, path: tuple[object, ...] = ()
) -> Iterator[tuple[tuple[object, ...], Cell]]:
    if isinstance(node, list) and not (node and isinstance(node[0], dict)):
        return  # lists of numbers (map rows, curves) hold no rate: skip them whole
    for key, v in node.items() if isinstance(node, dict) else enumerate(node):
        if key == "previous":
            continue
        rate = isinstance(v, dict) and is_rate(v)
        name: object = key
        if isinstance(node, list) and isinstance(v, dict) and not rate:
            name = _identity(v)
        elif isinstance(node, dict) and isinstance(key, str) and key.endswith("_rate"):
            name = (key, node.get(key.removesuffix("_rate")))
        if rate:
            yield (*path, name), (node, key)
        elif isinstance(v, dict | list):
            yield from _cells(v, (*path, name))


# a parent answer and the answers published under it: a season over its events (same slice), a
# window over its game slices and over its side slices; indexed once, linear in the rows
# the cell a team's record is compared with: a team's games over its head-to-head games against
# each opponent (same window), x and n: a one-game opponent has no block, so what the shown blocks
# leave of the record could be that game
RECORD = ("record", "games")
MEETINGS = ("head_to_head", "games")


def _relations_of(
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
        if kind := slice_.split(":")[0] if ":" in slice_ else "":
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
def _leaking(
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


def _value(cell: Cell, field: str) -> int:
    return cell[0][cell[1]][field]


def _items(
    cells: dict[tuple[object, ...], Cell], paths: list[tuple[object, ...]] | None
) -> Iterable[tuple[tuple[object, ...], Cell]]:
    return cells.items() if paths is None else [(p, cells[p]) for p in paths if p in cells]


def _fields(only: list[tuple[object, ...]] | None) -> tuple[str, ...]:
    return ("n",) if only == [RECORD] else ("x", "n")


# The leaking cells of the stored answers as (row index, cell).
def cell_leaks(rows: list[dict[str, Any]]) -> list[tuple[int, Cell]]:
    cells = Shown(rows)
    return [
        (i, cells[i][path])
        for i, children, only in _relations_of(rows)
        for path, _ in _leaking(cells, i, children, only, _fields(only))
    ]


# The writer: hides the smallest shown part of each leaking cell with `hide` (the parent when no
# part holds any of it). A hidden cell counts 0 in the relations where its answer is a part, so only
# those are checked again.
def settle_cells(rows: list[dict[str, Any]], hide: Callable[[Cell], None]) -> None:
    cells = Shown(rows)
    relations = _relations_of(rows)
    as_child: dict[int, list[int]] = defaultdict(list)
    for r, (_, children, _only) in enumerate(relations):
        for j in children:
            as_child[j].append(r)
    todo: list[tuple[int, list[tuple[object, ...]] | None]] = [
        (r, only) for r, (_, _, only) in enumerate(relations)
    ]
    # the other team's matchup answer holds the same games: hiding one hides both
    where = {
        (r["team"], r["opponent"], r["window"]): j
        for j, r in enumerate(rows)
        if r["feature"] == "matchup" and r["opponent"] and not r["slice"]
    }

    def hide_part(j: int, path: tuple[object, ...]) -> None:
        hide(cells[j].pop(path))
        todo.extend((up, [path]) for up in as_child[j])
        r = rows[j]
        mirror = where.get((r["opponent"], r["team"], r["window"])) if path == RECORD else None
        if mirror is not None and path in cells[mirror]:
            hide_part(mirror, path)

    while todo:
        r, paths = todo.pop()
        parent, children, only = relations[r]
        if only and paths and not set(paths) <= set(only):
            continue
        for path, field in _leaking(cells, parent, children, paths, _fields(only)):
            # the smallest shown part that holds some of the count goes, so the parent stays
            parts = [j for j in children if path in cells[j] and _value(cells[j][path], field)]
            if parts:
                j = min(parts, key=lambda j: _value(cells[j][path], field))
                hide_part(j, path)
                todo.append((r, [path]))
            else:
                hide(cells[parent].pop(path))
                todo += [(up, [path]) for up in as_child[parent]]


def cell_remainders(rows: list[dict[str, Any]]) -> list[Finding]:
    found = {
        (r["feature"], r["team"], r["window"], r["opponent"])
        for i, _ in cell_leaks(rows)
        for r in [rows[i]]
    }
    return [
        Finding("answers", f"{f}/{t}/{w}/{o}/cells", "one_game_remainder")
        for f, t, w, o in sorted(found)
    ]
