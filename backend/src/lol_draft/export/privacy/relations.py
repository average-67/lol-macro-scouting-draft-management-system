# Pure relations of the privacy floor: a total and the parts published under it must not leave one
# game. The export writer reads them to hide what leaks (`privacy/settle.py`) and the scan reads
# them to report what is left (`leak/`); neither reads the other (docs/decisions.md, section 3).
# Only the writer uses `windows_to_drop`, `kept_slices` and `dropped`; the scan reads the rest.

import re
from collections import defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.core.floor import MIN_GAMES, keep_group, one_game
from lol_draft.core.part import PARTS, WHOLE, Part
from lol_draft.core.windows import is_derived

if TYPE_CHECKING:
    from collections.abc import Callable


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
