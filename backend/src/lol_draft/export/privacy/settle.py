# The writer's repairs: what the floor drops and what a subtraction would give away is hidden or
# left out here, so the scan (`leak/`) finds nothing. Only the export writer reads this module.
#
# `settle` runs four passes over the stored tables, in this order and nothing else:
#
# 1. event remainders: an answer of a season or range whose count is one game off the answers
#    nested with it goes (its slice is marked suppressed, at the end of the markers). It reads the
#    counts of the whole answers, so it runs before anything hides a count.
# 2. withheld ranges: a patch range whose players or draft habits whole answer pass 1 or the floor
#    took away is served nowhere (answers, markers, catalog, aliases, nesting, filters). It needs
#    pass 1 to have dropped what it drops, to test for the presence of those whole answers.
# 3. combo wins: a combo's won record that subtraction could give for one game is hidden. It needs
#    pass 2, or it would hide records of answers that pass 2 withholds anyway.
# 4. cell leaks: a cell one game off its parts is hidden in its smallest shown part. It runs last:
#    it skips cells that are already hidden (so after pass 3), and passes 1 to 3 read the answer
#    counts (`answer_games`), which this pass can hide.
#
# The row order of the answers (feature by feature, then team) is load-bearing: the passes group
# by dict and the cell worklist pops last in, first out. Any set iterated here is sorted.

import logging
from collections import defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.core.evidence import Rate
from lol_draft.core.floor import is_rate, one_game
from lol_draft.core.part import parse_slice
from lol_draft.core.windows import is_derived
from lol_draft.export.privacy.cells import (
    LISTS,
    RECORD,
    Cell,
    Shown,
    combo_leak,
    combos,
    fields_of,
    leaking,
    relations_of,
    value_of,
)
from lol_draft.export.privacy.relations import answer_games, windows_to_drop
from lol_draft.schemas.enums import Feature

if TYPE_CHECKING:
    from collections.abc import Callable, Sequence

type Tables = dict[str, list[dict[str, Any]]]
type Nesting = dict[str, set[tuple[str, str]]]
CORE = (Feature.players, Feature.habits)


def hidden_rate(unit: str) -> dict[str, Any]:
    return Rate(x=0, n=0, unit=unit, hidden=True).model_dump(mode="json")


# a rate over one game is that game; it becomes a hidden 0 of 0. A record whose games leave one
# for its hidden blue or red games gives that game away by subtraction: its parts go too. Every
# dumped answer passes here, so numbers and flags are copied without a call.
def no_single_games(value: object) -> object:
    if isinstance(value, dict):
        if is_rate(value):
            samples = value.get("_game_samples")
            if one_game(value["n"]) or (samples is not None and one_game(samples)):
                return hidden_rate(value["unit"])
            out = _copied(value)
            out.pop("_game_samples", None)
            return out
        sides = ("blue", "red")
        if {"games", *sides} <= value.keys():
            shown = sum(0 if one_game(value[k]["n"]) else value[k]["n"] for k in sides)
            if one_game(value["games"]["n"] - shown):
                value = {**value, **{k: hidden_rate(value[k]["unit"]) for k in sides}}
        return _copied(value)
    if isinstance(value, list):
        kept = []
        for v in value:
            kind = type(v)
            if kind is dict or kind is list:
                if not one_game_line(v):
                    kept.append(no_single_games(v))
            else:
                kept.append(v)
        return kept
    return value


def _copied(value: dict[str, Any]) -> dict[str, Any]:
    out = {}
    for k, v in value.items():
        kind = type(v)
        out[k] = no_single_games(v) if kind is dict or kind is list else v
    return out


# a role or player's line over one game (an int count, no rate to hide) is left out
def one_game_line(item: object) -> bool:
    if not isinstance(item, dict) or not {"role", "games"} <= item.keys():
        return False
    games = item.get("games")
    return isinstance(games, int) and one_game(games)


def hide_wins(body: dict[str, Any], won: str) -> None:
    for name in LISTS:
        for c in combos(body, name):
            c[won] = hidden_rate(c[won]["unit"])


def settle(
    tables: Tables, windows: dict[str, list[str]], nesting: Nesting, core: Sequence[str] = CORE
) -> dict[str, list[str]]:
    """Runs the four passes over `tables` in place; returns the windows still served."""
    drop_remainder_answers(tables, nesting)
    windows = withhold_ranges(tables, windows, core)
    settle_combo_wins(tables["answers"])
    hide_cell_leaks(tables["answers"])
    # a cell hidden by pass 4 can leave a combo record that pass 3 had cleared one game short
    settle_combo_wins(tables["answers"])
    return windows


# 1. the windows of an answer family that leave one game against their season or against a window
# they are nested with: the answer goes and a marker tells the API "too few games" from "no games"
def drop_remainder_answers(tables: Tables, nesting: Nesting) -> None:
    grouped: dict[tuple[str, str, str, str], dict[str, int]] = {}
    for answer in tables["answers"]:
        if (n := answer_games(answer)) is None:
            continue
        key = (answer["feature"], answer["team"], answer["opponent"], answer["slice"])
        grouped.setdefault(key, {})[answer["window"]] = n

    dropped: set[tuple[str, str, str, str, str]] = set()
    for (feature, team, opponent, slice_), counts in grouped.items():
        for window in windows_to_drop(counts, nesting.get(team, set())):
            dropped.add((feature, team, window, opponent, slice_))

    if dropped:
        kept = []
        for answer in tables["answers"]:
            key = tuple(answer[k] for k in ("feature", "team", "window", "opponent", "slice"))
            if key in dropped:
                names = ("team", "window", "opponent", "slice")
                marker = {"feature": answer["feature"], **{k: answer[k] for k in names}}
                tables["suppressed"].append(marker)
            else:
                kept.append(answer)
        tables["answers"] = kept


# 2. A patch range whose players or draft habits answer the floor or a remainder took away is not
# served at all, so the default window never lands on "too few games"; its filters entries say why.
def withhold_ranges(
    tables: Tables, windows: dict[str, list[str]], core: Sequence[str]
) -> dict[str, list[str]]:
    whole = {
        (a["feature"], a["team"], a["window"])
        for a in tables["answers"]
        if not a["opponent"] and not a["slice"]
    }
    gone = {
        (team, window)
        for team, team_windows in windows.items()
        for window in team_windows
        if is_derived(window) and any((f, team, window) not in whole for f in core)
    }
    if not gone:
        return windows

    def hit(row: dict[str, Any]) -> bool:
        return (row["team"], row["window"]) in gone or (row["opponent"], row["window"]) in gone

    tables["answers"] = [
        a for a in tables["answers"] if not (hit(a) and a["feature"] != Feature.filters)
    ]
    tables["suppressed"] = [m for m in tables["suppressed"] if not hit(m)]
    tables["catalog_windows"] = [
        w for w in tables["catalog_windows"] if (w["team"], w["window"]) not in gone
    ]
    tables["window_aliases"] = [
        a for a in tables["window_aliases"] if (a["team"], a["window"]) not in gone
    ]
    tables["window_nesting"] = [
        n
        for n in tables["window_nesting"]
        if (n["team"], n["inner"]) not in gone and (n["team"], n["outer"]) not in gone
    ]
    for answer in tables["answers"]:
        if answer["feature"] == Feature.filters:
            unlist(answer["payload"], {w for t, w in gone if t == answer["team"]})
    return {t: [w for w in ws if (t, w) not in gone] for t, ws in windows.items()}


def unlist(body: dict[str, Any], gone: set[str]) -> None:
    body["unavailable"] += [w for w in body["windows"] if w["value"] in gone]
    body["windows"] = [w for w in body["windows"] if w["value"] not in gone]
    if body["meta"] and body["meta"]["value"] in gone:
        body["meta"] = None


# 3. A combo's won record that subtraction could give for one game hides first in the game slices,
# then in the whole window: the team's per team and window, the league's per window.
def settle_combo_wins(answers: list[dict[str, Any]]) -> None:
    groups: dict[tuple[str, str, str], list[dict[str, Any]]] = {}
    for a in answers:
        habits = a["feature"] == Feature.habits and not a["opponent"]
        if habits and isinstance(a["payload"], dict):
            groups.setdefault(("won", a["team"], a["window"]), []).append(a)
            groups.setdefault(("league_won", "", a["window"]), []).append(a)
    for (won, _, _), group in groups.items():
        for kind in ("game", ""):
            if not combo_leak([(a["slice"], a["payload"]) for a in group], won):
                break
            for a in group:
                if not kind or parse_slice(a["slice"])[0] == kind:
                    hide_wins(a["payload"], won)


# 4. a cell whose subtraction from its parts leaves one game is hidden in the parent
def hide_cell_leaks(answers: list[dict[str, Any]]) -> None:
    hidden = 0

    def hide(cell: Cell) -> None:
        nonlocal hidden
        container, key = cell
        container[key] = hidden_rate(container[key]["unit"])
        hidden += 1

    settle_cells(answers, hide)
    logging.getLogger(__name__).info("cells hidden by the cell check: %d", hidden)


# The writer: hides the smallest shown part of each leaking cell with `hide` (the parent when no
# part holds any of it). A hidden cell counts 0 in the relations where its answer is a part, so only
# those are checked again.
def settle_cells(rows: list[dict[str, Any]], hide: Callable[[Cell], None]) -> None:
    cells = Shown(rows)
    relations = relations_of(rows)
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
        for path, field in leaking(cells, parent, children, paths, fields_of(only)):
            # the smallest shown part that holds some of the count goes, so the parent stays
            parts = [j for j in children if path in cells[j] and value_of(cells[j][path], field)]
            if parts:
                j = min(parts, key=lambda j: value_of(cells[j][path], field))
                hide_part(j, path)
                todo.append((r, [path]))
            else:
                hide(cells[parent].pop(path))
                todo += [(up, [path]) for up in as_child[parent]]
