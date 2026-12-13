from collections import defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.core.floor import MIN_GAMES
from lol_draft.core.windows import is_derived
from lol_draft.export.leak.cells import cell_remainders
from lol_draft.export.leak.payload import SEASON, Finding, is_one_game, season_of

if TYPE_CHECKING:
    from collections.abc import Iterator


# rule 6: a total minus the parts published under it is 0 or 2+ games, else subtraction gives one
# game. A part the floor dropped counts as 0.
def remainder(total: object, parts: list[int]) -> bool:
    return isinstance(total, int) and is_one_game(total - sum(parts))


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
            children[s] = [g for w, g in events.items() if season_of(w) == s]
        out += [
            Finding("catalog_windows", f"{team}/{w}", "one_game_remainder")
            for w, parts in children.items()
            if remainder(games.get(w), parts)
        ]
    return out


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
                if w != season and season_of(w) == season and games >= MIN_GAMES
            ]
            if remainder(n, parts):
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
        if remainder(total, parts):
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
        if record and remainder(n, [record[k]["n"] for k in ("blue", "red")]):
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
            if remainder(cuts.get(""), parts):
                out.append(
                    Finding("answers", f"{feature}/{team}/{window}/{prefix}", "one_game_remainder")
                )
    out += _matchup_remainders(rows, catalog_windows or [])
    out += _combo_remainders(rows)
    out += cell_remainders(rows)
    return out
