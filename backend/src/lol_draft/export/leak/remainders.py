from collections import defaultdict
from typing import Any

from lol_draft.core.floor import MIN_GAMES
from lol_draft.export.leak.payload import Finding
from lol_draft.export.privacy.cells import cell_leaks, combo_leak
from lol_draft.export.privacy.relations import (
    answer_games,
    everywhere,
    nesting_of,
    range_one_off,
    remainder,
    season_leaks,
    window_leaks,
)

# The scan's reading of the relations: each leak found becomes a Finding naming its place.


# catalog_windows: "all" over its seasons, a season over its events
def window_remainders(rows: list[dict[str, Any]]) -> list[Finding]:
    return [
        Finding("catalog_windows", f"{team}/{w}", "one_game_remainder")
        for team, w in window_leaks(rows)
    ]


def _event_answer_remainders(
    windows: dict[tuple[object, ...], dict[str, int]],
) -> list[Finding]:
    return [
        Finding(
            "answers",
            f"{feature}/{team}/{opponent}/{season}/{slice_}/events",
            "one_game_remainder",
        )
        for (feature, team, opponent, slice_), counts in windows.items()
        for season in season_leaks(counts)
    ]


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
        if (n := answer_games(r)) is None:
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
    nested = None if nesting is None else nesting_of(nesting)
    out += [
        Finding("answers", f"{feature}/{team}/{opponent}/{window}/{slice_}", "one_game_remainder")
        for (feature, team, opponent, slice_), counts in windows.items()
        for window in sorted(
            range_one_off(counts, everywhere(counts) if nested is None else nested[str(team)])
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
