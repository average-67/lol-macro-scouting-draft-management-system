# Findings never contain leaked values because the CLI logs them (docs/decisions.md, section 2).

import re
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from dataclasses import field as dc_field
from pathlib import Path
from typing import TYPE_CHECKING, Any

from lol_draft.core.floor import FORBIDDEN_COLUMNS, GRID, MIN_GAMES, keep_cell, one_game
from lol_draft.core.windows import is_derived
from lol_draft.dao.app import AppDao
from lol_draft.dao.app_schema import answers, manifest
from lol_draft.dao.counters import CounterDao
from lol_draft.dao.engine import connect

if TYPE_CHECKING:
    from collections.abc import Callable, Iterable, Iterator

    from sqlalchemy import Engine

# payload keys that name one game, series or moment, beyond the forbidden columns
FORBIDDEN_KEYS = FORBIDDEN_COLUMNS | {"round", "t", "evidence", "game", "series"}
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.IGNORECASE)
NUMBER = re.compile(r"^\d{3,}$")
SEASON = re.compile(r"^20\d\d$")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}")
JSON_TABLES = {answers.name: "payload", manifest.name: "value"}
TEMPORAL = ("DATE", "TIME", "INTERVAL")  # DuckDB types of a date or time (TIMESTAMP too)
# the counter group that must reach 2 games: its key columns and the column that counts; a
# `games` column is checked on every row of every table
SPANS = {
    "role_slots": (["team", "seq"], "k"),
    "role_answers": (["role", "enemy"], "k"),
    "pairs": (["mate", "role"], "k"),
    "lane_pairs": (["role", "champion", "opponent"], "n"),
}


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
def _text(value: str, known: Known) -> str | None:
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


def _one_game(n: object) -> bool:
    return isinstance(n, int) and one_game(n)


# a key that is itself an ID or a date is reported at its parent, so a finding never carries it
def payload(table: str, at: str, value: object, known: Known = NOTHING) -> list[Finding]:
    out = []
    if isinstance(value, dict):
        out += [Finding(table, at, rule) for rule in _groups(value)]
        for key, v in value.items():
            name = str(key).split(":")[0]
            if name in FORBIDDEN_KEYS:
                out.append(Finding(table, at, "forbidden_column"))
            if rule := _text(name, known):
                out.append(Finding(table, at, rule))
            out += payload(table, at if rule else f"{at}.{key}", v, known)
    elif isinstance(value, list):
        for i, v in enumerate(value):
            out += payload(table, f"{at}[{i}]", v, known)
    elif isinstance(value, str) and (rule := _text(value, known)):
        out.append(Finding(table, at, rule))
    return out


def _groups(v: dict) -> list[str]:
    out = []
    if {"x", "n", "unit"} <= v.keys() and _one_game(v["n"]):
        out.append("one_game_group")
    if v.get("hidden") is True and (v.get("x") or v.get("n")):
        out.append("hidden_with_counts")
    games = v.get("games")
    if _one_game(games) or (
        isinstance(v.get("value"), str) and isinstance(games, int) and games < MIN_GAMES
    ):
        out.append("one_game_group")
    if "lead" in v and any(_one_game(g) for g in v.get("games") or []):
        out.append("one_game_group")
    if {"lead", "wins", "losses"} <= v.keys() and [w is None for w in v["wins"]] != [
        loss is None for loss in v["losses"]
    ]:
        out.append("unpaired_gold_split")
    if {"rows", "grid"} <= v.keys():
        if v["grid"] > GRID:
            out.append("fine_grid")
        if any(not keep_cell(r[-1]) for r in [*v["rows"], *v.get("league", [])]):
            out.append("thin_cell")
    return out


# rule 6: a total minus the parts published under it is 0 or 2+ games, else subtraction gives one
# game. A part the floor dropped counts as 0.
def _remainder(total: object, parts: list[int]) -> bool:
    return isinstance(total, int) and _one_game(total - sum(parts))


def _season(window: str) -> str | None:
    return year if SEASON.match(year := window.rsplit("-", 1)[-1]) else None


# catalog_windows: "all" over its seasons, a season over its events (the event slug ends in the
# season)
def window_remainders(rows: list[dict[str, Any]]) -> list[Finding]:
    by_team: dict[str, dict[str, int]] = defaultdict(dict)
    for r in rows:
        by_team[str(r["team"])][str(r["window"])] = int(r["games"])
    out = []
    for team, games in by_team.items():
        seasons = {w: g for w, g in games.items() if SEASON.match(w)}
        events = {w: g for w, g in games.items() if w != "all" and w not in seasons}
        children = {"all": list(seasons.values())}
        for s in seasons:
            children[s] = [g for w, g in events.items() if _season(w) == s]
        out += [
            Finding("catalog_windows", f"{team}/{w}", "one_game_remainder")
            for w, parts in children.items()
            if _remainder(games.get(w), parts)
        ]
    return out


# a patch range may sit in another window or hold it: an answer count one game off the count of a
# window it is nested with is that game. `nested` is (inner, outer) pairs of one team (the
# `window_nesting` table); the range of the pair is dropped, the outer one when both are ranges.
def range_one_off(counts: dict[str, int], nested: set[tuple[str, str]]) -> set[str]:
    return {
        outer if is_derived(outer) else inner
        for inner, outer in nested
        if inner in counts and outer in counts and _one_game(abs(counts[outer] - counts[inner]))
    }


# with no nesting known, any range may sit in or hold any other window
def _everywhere(counts: dict[str, int]) -> set[tuple[str, str]]:
    return {(a, b) for a in counts for b in counts if a != b and (is_derived(a) or is_derived(b))}


def _nested(rows: list[dict[str, Any]]) -> dict[str, set[tuple[str, str]]]:
    out: dict[str, set[tuple[str, str]]] = defaultdict(set)
    for r in rows:
        out[str(r["team"])].add((str(r["inner"]), str(r["outer"])))
    return out


def _games(row: dict[str, Any]) -> int | None:
    body = row["payload"]
    if not isinstance(body, dict):
        return None
    found = (body.get("record") or {}).get("games")
    if found is None and body.get("players"):
        found = body["players"][0].get("games")
    return found.get("n") if isinstance(found, dict) else None


def _event_answer_remainders(
    windows: dict[tuple[object, ...], dict[str, int]],
) -> list[Finding]:
    out = []
    for (feature, team, opponent, slice_), counts in windows.items():
        seasons = {w: n for w, n in counts.items() if SEASON.match(w)}
        for season, n in seasons.items():
            parts = [
                games
                for w, games in counts.items()
                if w != season and _season(w) == season and games >= MIN_GAMES
            ]
            if _remainder(n, parts):
                out.append(
                    Finding(
                        "answers",
                        f"{feature}/{team}/{opponent}/{season}/{slice_}/events",
                        "one_game_remainder",
                    )
                )
    return out


def _matchup_remainders(
    rows: list[dict[str, Any]], catalog_windows: list[dict[str, Any]]
) -> list[Finding]:
    totals = {(r["team"], r["window"]): r["games"] for r in catalog_windows}
    out = []
    for r in rows:
        body = r["payload"]
        if r["feature"] != "matchup" or not r["opponent"] or not isinstance(body, dict):
            continue
        strength = body.get("strength") or {}
        total = totals.get((r["opponent"], r["window"]))
        if total is None and str(strength.get("season")) == r["window"]:
            record = (strength.get("records") or {}).get(r["opponent"])
            total = record.get("n") if isinstance(record, dict) else None
        parts = [
            game["side"]["n"]
            for game in body.get("side_by_game", [])
            if game.get("side", {}).get("n", 0) >= MIN_GAMES
        ]
        if _remainder(total, parts):
            out.append(
                Finding(
                    "answers",
                    f"matchup/{r['team']}/{r['opponent']}/{r['window']}/side_by_game",
                    "one_game_remainder",
                )
            )
    return out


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
    if any(_remainder(total, parts) for total, parts in _relations(cells, totals)):
        return True
    return won == "league_won" and any(_remainder(t, p) for t, p in _team_sums(bodies))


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


def _combo_remainders(rows: list[dict[str, Any]]) -> list[Finding]:
    groups: dict[tuple[str, str, str], list[tuple[str, dict[str, Any]]]] = defaultdict(list)
    for r in rows:
        if r["feature"] == "draft_habits" and not r["opponent"] and isinstance(r["payload"], dict):
            body = (str(r["slice"]), r["payload"])
            groups["won", r["team"], r["window"]].append(body)
            groups["league_won", "", r["window"]].append(body)
    return [
        Finding("answers", f"draft_habits/{team}/{window}/{won}", "one_game_remainder")
        for (won, team, window), bodies in groups.items()
        if combo_leak(bodies, won)
    ]


# a window's games over its game-of-series slices and over its side slices, and a record's games
# over its blue and red games; season answers over their event answers
def answer_remainders(
    rows: list[dict[str, Any]],
    catalog_windows: list[dict[str, Any]] | None = None,
    nesting: list[dict[str, Any]] | None = None,
) -> list[Finding]:
    groups: dict[tuple[object, ...], dict[str, int]] = defaultdict(dict)
    windows: dict[tuple[object, ...], dict[str, int]] = defaultdict(dict)
    out = []
    for r in rows:
        if (n := _games(r)) is None:
            continue
        key = (r["feature"], r["team"], r["opponent"], str(r["slice"]))
        windows[key][str(r["window"])] = n
        if not r["opponent"]:
            groups[r["feature"], r["team"], r["window"]][str(r["slice"])] = n
        record = (r["payload"] or {}).get("record")
        if record and _remainder(n, [record[k]["n"] for k in ("blue", "red")]):
            out.append(
                Finding(
                    "answers",
                    f"{r['feature']}/{r['team']}/{r['window']}/{r['slice']}",
                    "one_game_remainder",
                )
            )
    out += _event_answer_remainders(windows)
    nested = None if nesting is None else _nested(nesting)
    out += [
        Finding("answers", f"{feature}/{team}/{opponent}/{window}/{slice_}", "one_game_remainder")
        for (feature, team, opponent, slice_), counts in windows.items()
        for window in sorted(
            range_one_off(counts, _everywhere(counts) if nested is None else nested[str(team)])
        )
    ]
    for (feature, team, window), cuts in groups.items():
        for prefix in ("game:", "side:"):
            parts = [n for k, n in cuts.items() if k.startswith(prefix)]
            if _remainder(cuts.get(""), parts):
                out.append(
                    Finding("answers", f"{feature}/{team}/{window}/{prefix}", "one_game_remainder")
                )
    out += _matchup_remainders(rows, catalog_windows or [])
    out += _combo_remainders(rows)
    out += _cell_remainders(rows)
    return out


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
        is_rate = isinstance(v, dict) and {"x", "n", "unit"} <= v.keys()
        name: object = key
        if isinstance(node, list) and isinstance(v, dict) and not is_rate:
            name = _identity(v)
        elif isinstance(node, dict) and isinstance(key, str) and key.endswith("_rate"):
            name = (key, node.get(key.removesuffix("_rate")))
        if is_rate:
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
        if not SEASON.match(window) and (year := _season(window)):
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


def _cell_remainders(rows: list[dict[str, Any]]) -> list[Finding]:
    found = {
        (r["feature"], r["team"], r["window"], r["opponent"])
        for i, _ in cell_leaks(rows)
        for r in [rows[i]]
    }
    return [
        Finding("answers", f"{f}/{t}/{w}/{o}/cells", "one_game_remainder")
        for f, t, w, o in sorted(found)
    ]


def _counters(app: Engine) -> list[Finding]:
    counters = CounterDao(app)
    out = []
    for name, (keys, column) in SPANS.items():
        if small := counters.small_groups(name, keys, column, MIN_GAMES):
            out.append(Finding(name, f"{small} groups", "one_game_group"))
    return out


def _columns(
    table: str, row: dict[str, object], columns: list[str], known: Known
) -> Iterator[Finding]:
    for c in columns:
        value = row[c]
        for v in value if isinstance(value, list) else [value]:
            if isinstance(v, str) and (rule := _text(v, known)):
                yield Finding(table, c, rule)
        if c == "games" and _one_game(value):
            yield Finding(table, c, "one_game_group")


# the tables the remainder rules read whole
REMAINDER_TABLES = ("answers", "catalog_windows", "window_nesting")


# With workers each scans its share of every table's rows (by rowid) in another process while
# this one checks the counters and remainders; findings come table by table within each share.
def scan(app: Engine, known: Known = NOTHING, workers: int = 1) -> list[Finding]:
    dao = AppDao(app)
    out = _column_types(dao.types())
    path = app.url.database
    if workers < 2 or not path:  # noqa: PLR2004
        stored = dict(dao.tables())
        return [*out, *_rows(stored, known), *_rest(app, stored)]
    with ProcessPoolExecutor(workers) as pool:
        shares = [pool.submit(_share, path, known, (k, workers)) for k in range(workers)]
        rest = _rest(app, dict(dao.tables(REMAINDER_TABLES)))
        return [*out, *(f for share in shares for f in share.result()), *rest]


def _share(path: str, known: Known, share: tuple[int, int]) -> list[Finding]:
    app = connect(Path(path), read_only=True)
    try:
        return _rows(dict(AppDao(app).tables(share=share)), known)
    finally:
        app.dispose()


def _column_types(types: dict[str, dict[str, str]]) -> list[Finding]:
    out = [
        Finding(table, c, "forbidden_column")
        for table, columns in types.items()
        for c in columns
        if c in FORBIDDEN_COLUMNS
    ]
    out += [
        Finding(table, c, "date")
        for table, columns in types.items()
        for c, kind in columns.items()
        if kind.startswith(TEMPORAL)
    ]
    return out


def _rows(stored: dict[str, list[dict[str, Any]]], known: Known) -> list[Finding]:
    out = []
    for table, rows in stored.items():
        body = JSON_TABLES.get(table)
        for row in rows:
            keys = [c for c in row if c != body]
            found = [*_columns(table, row, keys, known)]
            if body:
                # the row's key names the place unless the key itself leaks
                at = "/".join(str(row[c]) for c in keys) if not found else table
                found += payload(table, at, row[body], known)
            out += found
    return out


def _rest(app: Engine, stored: dict[str, list[dict[str, Any]]]) -> list[Finding]:
    return [
        *_counters(app),
        *window_remainders(stored.get("catalog_windows", [])),
        *answer_remainders(
            stored.get("answers", []),
            stored.get("catalog_windows", []),
            stored.get("window_nesting", []),
        ),
    ]
