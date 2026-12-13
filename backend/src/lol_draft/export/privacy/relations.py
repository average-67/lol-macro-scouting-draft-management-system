# Pure relations of the privacy floor: a total and the parts published under it must not leave one
# game. The export writer reads them to hide what leaks (`privacy/settle.py`) and the scan reads
# them to report what is left (`leak/`); neither reads the other (docs/decisions.md, section 3).
# Only the writer uses `windows_to_drop`, `kept_slices` and `dropped`; the scan reads the rest.

import re
from collections import defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.core.floor import MIN_GAMES, is_rate, keep_group, one_game
from lol_draft.core.part import PARTS, WHOLE, Part
from lol_draft.core.windows import is_derived

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Iterator


SEASON = re.compile(r"^20\d\d$")


def season_of(window: str) -> str | None:
    return year if SEASON.match(year := window.rsplit("-", 1)[-1]) else None


def is_one_game(n: object) -> bool:
    return isinstance(n, int) and one_game(n)


# rule 6: a total minus the parts published under it is 0 or 2+ games, else subtraction gives one
# game. A part the floor dropped counts as 0.
def remainder(total: object, parts: list[int]) -> bool:
    return isinstance(total, int) and is_one_game(total - sum(parts))


# catalog_windows rows: "all" over its seasons, a season over its events (the event slug ends in
# the season); the (team, window) pairs that leave one game
def window_leaks(rows: list[dict[str, Any]]) -> list[tuple[str, str]]:
    by_team: dict[str, dict[str, int]] = defaultdict(dict)
    for r in rows:
        by_team[str(r["team"])][str(r["window"])] = int(r["games"])
    out = []
    for team, games in by_team.items():
        seasons = {w: g for w, g in games.items() if SEASON.match(w)}
        events = {w: g for w, g in games.items() if w != "all" and w not in seasons}
        children = {"all": list(seasons.values())}
        for s in seasons:
            children[s] = [g for w, g in events.items() if season_of(w) == s]
        out += [(team, w) for w, parts in children.items() if remainder(games.get(w), parts)]
    return out


# The seasons of one answer family (feature, team, opponent, slice; games by window) that leave one
# game over their events of 2+ games.
def season_leaks(counts: dict[str, int]) -> list[str]:
    return [
        season
        for season, n in counts.items()
        if SEASON.match(season)
        and remainder(
            n,
            [
                games
                for w, games in counts.items()
                if w != season and season_of(w) == season and games >= MIN_GAMES
            ],
        )
    ]


# the event whose answer the writer drops so its season's count is no longer one game off: the
# smallest of the season's events of 2+ games
def _event_to_drop(season: str, counts: dict[str, int]) -> str | None:
    events = [
        (w, n)
        for w, n in counts.items()
        if w != season and w.rsplit("-", 1)[-1] == season and n >= MIN_GAMES
    ]
    if one_game(counts[season] - sum(n for _, n in events)) and events:
        return min(events, key=lambda event: (event[1], event[0]))[0]
    return None


# a patch range may sit in another window or hold it: an answer count one game off the count of a
# window it is nested with is that game. `nested` is (inner, outer) pairs of one team (the
# `window_nesting` table); the range of the pair is dropped, the outer one when both are ranges.
def range_one_off(counts: dict[str, int], nested: set[tuple[str, str]]) -> set[str]:
    return {
        outer if is_derived(outer) else inner
        for inner, outer in nested
        if inner in counts and outer in counts and is_one_game(abs(counts[outer] - counts[inner]))
    }


# with no nesting known, any range may sit in or hold any other window
def everywhere(counts: dict[str, int]) -> set[tuple[str, str]]:
    return {(a, b) for a in counts for b in counts if a != b and (is_derived(a) or is_derived(b))}


def nesting_of(rows: list[dict[str, Any]]) -> dict[str, set[tuple[str, str]]]:
    out: dict[str, set[tuple[str, str]]] = defaultdict(set)
    for r in rows:
        out[str(r["team"])].add((str(r["inner"]), str(r["outer"])))
    return out


# The windows of one answer family the writer drops: an event that leaves its season one game off,
# and a range one game off a window it is nested with (the pairs of `nested`).
def windows_to_drop(counts: dict[str, int], nested: set[tuple[str, str]]) -> set[str]:
    events = {
        w for season in counts if SEASON.match(season) and (w := _event_to_drop(season, counts))
    }
    return events | range_one_off(counts, nested)


# the games of an answer: its record's, else its first player's; economy lines carry a plain int, so
# no rate, no count
def answer_games(row: dict[str, Any]) -> int | None:
    body = row["payload"]
    if not isinstance(body, dict):
        return None
    found = (body.get("record") or {}).get("games")
    if found is None and body.get("players"):
        found = body["players"][0].get("games")
    return found.get("n") if isinstance(found, dict) else None


# Drop the smallest kept slice if subtraction would reveal a single game's slice: `games` of a
# family of slices, `whole` of the window. The slices that stay.
def kept_slices(games: dict[Part, int], whole: int) -> set[Part]:
    kept = {p: n for p, n in games.items() if keep_group(n)}
    if one_game(whole - sum(kept.values())) and kept:
        del kept[min(kept, key=lambda p: (kept[p], p.key))]
    return set(kept)


# whether the writer drops this slice: `count` is the games of a part of the window
def dropped(part: Part, count: Callable[[Part], int]) -> bool:
    family = [p for p in PARTS if (p.game_number is None) == (part.game_number is None)]
    return part not in kept_slices({p: count(p) for p in family}, count(WHOLE))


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
    if won == "league_won":
        games = _shown(record.get("league_blue"))
        if slice_.startswith("side:") or games is None:
            return {}
        return {("blue", "red"): 2 * games, ("blue",): games, ("red",): games}
    if slice_.startswith("side:"):
        return {(slice_.removeprefix("side:"),): _shown(record.get("games"))}
    return {
        sides: _shown(record.get("games" if len(sides) > 1 else sides[0])) for sides in SIDE_SETS
    }


def _combo_view(bodies: list[tuple[str, dict[str, Any]]], won: str) -> tuple[Cells, Totals]:
    cells: Cells = {}
    totals: Totals = {}
    for slice_, body in bodies:
        base = slice_ if slice_.startswith("game:") else ""
        # a side slice repeats the window's cells of its side and holds empty ones of the other
        for name in LISTS if not slice_.startswith("side:") else ():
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
        for name in LISTS if not slice_.startswith("side:") else ():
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
