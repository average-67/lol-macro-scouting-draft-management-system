import time
from typing import cast

import pytest

from lol_draft.export.answers import event_slugs
from lol_draft.export.leak.payload import payload
from lol_draft.export.leak.remainders import answer_remainders, window_remainders
from lol_draft.export.privacy.cells import cell_leaks, combo_leak
from lol_draft.export.privacy.relations import range_one_off, season_leaks, window_leaks
from lol_draft.export.privacy.settle import (
    drop_remainder_answers,
    hide_cell_leaks,
    no_single_games,
    settle,
    settle_cells,
    settle_combo_wins,
)
from lol_draft.schemas.catalog import WindowEntry
from lol_draft.schemas.enums import WindowKind


def rate(n: int) -> dict:
    return {"x": 0, "n": n, "unit": "games", "hidden": False}


def record(total: int, blue: int, red: int) -> dict:
    return {"record": {"games": rate(total), "blue": rate(blue), "red": rate(red)}}


def row(window: str, slice_: str, answer: dict) -> dict:
    return {
        "feature": "draft_habits",
        "team": "t",
        "window": window,
        "opponent": "",
        "slice": slice_,
        "payload": answer,
    }


def windows(**games: int) -> list[dict]:
    return [{"team": "t", "window": w, "games": g} for w, g in games.items()]


@pytest.mark.parametrize(("left", "flagged"), [(0, False), (1, True), (2, False)])
def test_season_against_its_events(left: int, *, flagged: bool) -> None:
    rows = windows(all=5, **{"2025": 5, "x-split-2025": 3, "y-split-2025": 2 - left})
    assert bool(window_remainders(rows)) is flagged


def test_all_against_its_seasons() -> None:
    rows = windows(all=5, **{"2024": 2, "2025": 2})
    assert [f.rule for f in window_remainders(rows)] == ["one_game_remainder"]


@pytest.mark.parametrize(("left", "flagged"), [(0, False), (1, True), (2, False)])
def test_game_slices_against_the_window(left: int, *, flagged: bool) -> None:
    rows = [
        row("all", "", record(5, 3, 2)),
        row("all", "game:1", record(2, 1, 1)),
        row("all", "game:2", record(3 - left, 2 - left, 1)),
    ]
    assert bool(answer_remainders(rows)) is flagged


def test_side_slices_against_the_window() -> None:
    rows = [row("all", "", record(5, 3, 2)), row("all", "side:blue", record(4, 4, 0))]
    assert {f.rule for f in answer_remainders(rows)} == {"one_game_remainder"}


def test_season_game_slice_against_its_events() -> None:
    rows = [
        row("2025", "game:3", record(3, 2, 1)),
        row("x-split-2025", "game:3", record(2, 1, 1)),
    ]
    assert {f.rule for f in answer_remainders(rows)} == {"one_game_remainder"}


def test_matchup_game_numbers_against_the_rival_record() -> None:
    answer = {
        "strength": {"season": 2025, "records": {"opponent": rate(3)}},
        "side_by_game": [{"game_number": 1, "side": rate(2), "first_pick": rate(2)}],
    }
    matchup_row = row("2025", "", answer)
    matchup_row.update(feature="matchup", opponent="opponent")

    assert [f.rule for f in answer_remainders([matchup_row])] == ["one_game_remainder"]


def test_blue_and_red_against_their_total() -> None:
    hidden = {"x": 0, "n": 0, "unit": "games", "hidden": True}
    answer = {"record": {"games": rate(5), "blue": rate(4), "red": hidden}}
    assert [f.rule for f in answer_remainders([row("all", "", answer)])] == ["one_game_remainder"]


def test_the_writer_hides_the_side_parts_of_a_record_that_leaves_one_game() -> None:
    out = cast("dict", no_single_games(record(5, 4, 1)))["record"]
    assert out["blue"]["hidden"]
    assert out["red"]["hidden"]
    assert out["games"]["n"] == 5


@pytest.mark.parametrize(
    ("win", "loss", "rules"),
    [(0, None, ["unpaired_gold_split"]), (None, 0, ["unpaired_gold_split"]), (None, None, [])],
)
def test_gold_split_must_be_shown_or_hidden_together_at_each_minute(
    win: int | None, loss: int | None, rules: list[str]
) -> None:
    curve = {"lead": [0, 50], "games": [6, 4], "wins": [20, win], "losses": [-20, loss]}
    assert [f.rule for f in payload("answers", "economy", {"gold": curve})] == rules


HIDDEN = {"x": 0, "n": 0, "unit": "games", "hidden": True}


# a draft habits body whose team record shows only its total; `won` maps (side, first pick) to the
# shown games of that start, None for a hidden one
def habits(games: int, won: dict[tuple[str, bool], int | None], league: int | None = None) -> dict:
    def shown(n: int | None) -> dict:
        return HIDDEN if n is None else rate(n)

    return {
        "record": {
            "games": rate(games),
            "blue": HIDDEN,
            "red": HIDDEN,
            "league_blue": shown(league),
        },
        "starts": [
            {"side": s, "first_pick": f, "won": shown(won.get((s, f), 0)), "league_won": HIDDEN}
            for s in ("blue", "red")
            for f in (True, False)
        ],
    }


@pytest.mark.parametrize(("hidden", "flagged"), [(1, True), (2, False)])
def test_a_hidden_start_against_the_record(hidden: int, *, flagged: bool) -> None:
    body = habits(4 + hidden, {("blue", True): 4, ("red", True): None})
    assert bool(combo_leak([("", body)], "won")) is flagged


@pytest.mark.parametrize(("left", "flagged"), [(1, True), (2, False)])
def test_a_start_against_its_game_slices(left: int, *, flagged: bool) -> None:
    bodies = [
        ("", habits(6, {("blue", True): 6})),
        ("game:1", habits(6 - left, {("blue", True): 6 - left})),
    ]
    assert bool(combo_leak(bodies, "won")) is flagged


def test_an_after_loss_start_against_the_window_start() -> None:
    body = habits(5, {("red", True): 5})
    body["after_loss"] = {"combos": [{"side": "red", "first_pick": True, "won": rate(4)}]}
    assert combo_leak([("", body)], "won") is True  # 5 - 4: one game 1
    body["after_loss"]["combos"][0]["won"] = rate(3)
    assert combo_leak([("", body)], "won") is False
    game1 = habits(2, {("red", True): 2})
    assert combo_leak([("", body), ("game:1", game1)], "won") is False  # 5 - 3 - 2
    body["after_loss"]["combos"][0]["won"] = rate(2)
    assert combo_leak([("", body), ("game:1", game1)], "won") is True  # 5 - 2 - 2


def test_the_league_starts_are_checked_across_teams() -> None:
    whole = habits(4, {}, league=4)
    whole["starts"][0]["league_won"] = rate(4)
    game1 = habits(3, {}, league=3)
    game1["starts"][0]["league_won"] = rate(3)
    rows = [row("all", "", whole), {**row("all", "game:1", game1), "team": "u"}]
    found = [f.where for f in answer_remainders(rows) if f.where.endswith("won")]
    assert found == ["draft_habits//all/league_won"]


def test_the_writer_hides_the_game_slices_first_then_the_window() -> None:
    clean = habits(6, {("blue", True): 6})
    leak = habits(5, {("blue", True): 4, ("red", True): None})
    answers = [
        row("all", "", clean),
        row("all", "game:1", habits(5, {("blue", True): 5})),
        row("2026", "", leak),
        row("2026", "game:1", habits(4, {("blue", True): 4})),
        row("2026", "game:2", habits(1, {("red", True): None})),
    ]
    settle_combo_wins(answers)
    shown = [
        (a["window"], a["slice"], not a["payload"]["starts"][0]["won"]["hidden"]) for a in answers
    ]
    assert shown == [
        ("all", "", True),
        ("all", "game:1", False),
        ("2026", "", False),
        ("2026", "game:1", False),
        ("2026", "game:2", False),
    ]
    assert not _combo_findings(answers)


def _combo_findings(rows: list[dict]) -> list[str]:
    return [f.where for f in answer_remainders(rows) if f.where.endswith("won")]


def test_a_side_slice_does_not_mask_the_window_starts() -> None:
    # found by Junie's review: the red slice's empty blue cells overwrote the window's
    whole = habits(6, {("blue", True): 5, ("red", False): None})
    red = habits(1, {("red", False): None})
    assert combo_leak([("", whole), ("side:red", red)], "won") is True


def test_the_league_start_against_every_team_start() -> None:
    # found by Junie's review: league minus the shown teams gives back a hidden team's game
    def team(won: int | None) -> dict:
        body = habits(4, {("blue", True): won})
        body["starts"][0]["league_won"] = rate(3)
        return body

    rows = [row("all", "", team(None)), {**row("all", "", team(2)), "team": "u"}]
    found = [f.where for f in answer_remainders(rows) if f.where.endswith("league_won")]
    assert found == ["draft_habits//all/league_won"]


def _pool(champion_games: dict[str, int | None]) -> dict:
    return {
        "players": [
            {
                "name": "p",
                "games": rate(9),
                "champions": [
                    {"champion": c, "games": HIDDEN if n is None else rate(n)}
                    for c, n in champion_games.items()
                ],
            }
        ]
    }


def _cell_findings(rows: list[dict]) -> list[str]:
    return [f.where for f in answer_remainders(rows) if f.where.endswith("cells")]


def test_a_season_champion_cell_against_its_events() -> None:
    # the event with one game of Zed is hidden: 5 - 4 gives that game back
    rows = [
        row("2025", "", _pool({"Zed": 5})),
        row("x-split-2025", "", _pool({"Zed": 4})),
        row("y-split-2025", "", _pool({"Zed": None})),
    ]
    assert _cell_findings(rows) == ["draft_habits/t/2025//cells"]
    rows[0]["payload"]["players"][0]["champions"][0]["games"] = rate(6)
    assert not _cell_findings(rows)


def test_a_window_cell_against_its_side_slices() -> None:
    rows = [
        row("all", "", _pool({"Zed": 5})),
        row("all", "side:blue", _pool({"Zed": 4})),
        row("all", "side:red", _pool({"Zed": None})),
    ]
    assert _cell_findings(rows) == ["draft_habits/t/all//cells"]


def test_a_matchup_cell_against_its_events() -> None:
    def matchup(n: int | None) -> dict:
        return {"side_by_game": [{"game_number": 1, "side": HIDDEN if n is None else rate(n)}]}

    rows = [
        {**row(w, "", matchup(n)), "feature": "matchup", "opponent": "o"}
        for w, n in (("2025", 5), ("x-split-2025", 4), ("y-split-2025", None))
    ]
    assert _cell_findings(rows) == ["matchup/t/2025/o/cells"]


def test_the_writer_hides_the_smallest_shown_part_a_subtraction_would_expose() -> None:
    answers = [
        row("2025", "", _pool({"Zed": 5, "Ahri": 6})),
        row("x-split-2025", "", _pool({"Zed": 4, "Ahri": 6})),
        row("y-split-2025", "", _pool({"Zed": None})),
    ]
    hide_cell_leaks(answers)
    season, event, _ = (a["payload"]["players"][0]["champions"] for a in answers)
    assert not season[0]["games"]["hidden"]  # the parent stays
    assert event[0]["games"]["hidden"]  # the shown part goes
    assert not season[1]["games"]["hidden"]
    assert not event[1]["games"]["hidden"]
    assert not _cell_findings(answers)


def test_a_head_to_head_game_number_cell_against_its_events() -> None:
    def matchup(n: int | None) -> dict:
        game = {"game_number": 2, "side": HIDDEN if n is None else rate(n)}
        return {"head_to_head": {"by_game_number": [{"game_number": 1, "side": rate(9)}, game]}}

    rows = [
        {**row(w, "", matchup(n)), "feature": "matchup", "opponent": "o"}
        for w, n in (("2025", 5), ("x-split-2025", 4), ("y-split-2025", None))
    ]
    assert _cell_findings(rows) == ["matchup/t/2025/o/cells"]
    rows[0]["payload"] = matchup(6)
    assert not _cell_findings(rows)


def _item(rate_: dict, **fields: object) -> dict:
    return {"champion": "Zed", "games": rate_, **fields}


def _players(item: dict) -> dict:
    return {"players": [{"name": "p", "games": rate(9), "champions": [item]}]}


def test_a_season_is_checked_against_its_own_side_slices_too() -> None:
    rows = [
        row("2025", "", _pool({"Zed": 5})),
        row("2025", "side:blue", _pool({"Zed": 4})),
        row("2025", "side:red", _pool({"Zed": None})),
    ]
    assert _cell_findings(rows) == ["draft_habits/t/2025//cells"]


def test_a_flag_that_differs_by_slice_does_not_break_the_match() -> None:
    rows = [
        row("all", "", _players(_item(rate(5), thin=False))),
        row("all", "side:blue", _players(_item(rate(4), thin=True))),
        row("all", "side:red", _players(_item(HIDDEN, thin=True))),
    ]
    assert _cell_findings(rows) == ["draft_habits/t/all//cells"]


def test_ban_pair_rates_are_matched_by_their_own_champion() -> None:
    def pair(ours: str, theirs: str, n: int | None) -> dict:
        shown = HIDDEN if n is None else rate(n)
        return {
            "bans": [{"ours": ours, "ours_rate": shown, "theirs": theirs, "theirs_rate": rate(2)}]
        }

    rows = [
        {**row(w, "", pair(o, t, n)), "feature": "matchup", "opponent": "o"}
        for w, o, t, n in (
            ("2025", "Zed", "Ahri", 5),
            ("x-split-2025", "Zed", "Lux", 4),
            ("y-split-2025", "Zed", "Ahri", None),
        )
    ]
    assert _cell_findings(rows) == ["matchup/t/2025/o/cells"]


def test_side_by_game_entries_are_matched_by_game_number() -> None:
    def games(one: int | None, two: int) -> dict:
        shown = HIDDEN if one is None else rate(one)
        return {
            "side_by_game": [
                {"game_number": 1, "side": shown},
                {"game_number": 2, "side": rate(two)},
            ]
        }

    def matchups(*parts: tuple[str, dict]) -> list[dict]:
        return [{**row(w, "", b), "feature": "matchup", "opponent": "o"} for w, b in parts]

    leak = matchups(
        ("2025", games(5, 4)), ("x-split-2025", games(4, 4)), ("y-split-2025", games(None, 0))
    )
    assert _cell_findings(leak) == ["matchup/t/2025/o/cells"]
    # game 2 adds up (4 = 4) and game 1 too (5 = 4 + 1 shown): no leak
    clean = matchups(
        ("2025", games(5, 4)), ("x-split-2025", games(4, 4)), ("y-split-2025", games(1, 0))
    )
    assert not _cell_findings(clean)


def test_a_previous_window_count_is_not_a_part_of_the_window() -> None:
    def champions(n: int) -> dict:
        return {"picks": [{"champion": "Zed", "picked": rate(9), "previous": rate(n)}]}

    rows = [row("2025", "", champions(5)), row("x-split-2025", "", champions(4))]
    assert not _cell_findings(rows)


def test_cell_checks_scale_over_a_realistic_export() -> None:
    # about 40 teams x 12 windows x 7 slices of a 300-cell answer: well under a few seconds
    cells = {"champions": [{"champion": f"c{i}", "games": rate(9)} for i in range(300)]}
    rows = [
        {**row(w, s, {"players": [{"name": "p", "games": rate(9), **cells}]}), "team": f"t{t}"}
        for t in range(40)
        for w in ("all", "2025", *(f"e{k}-split-2025" for k in range(10)))
        for s in ("", "side:blue", "side:red", "game:1", "game:2")
    ]
    start = time.perf_counter()
    assert not cell_leaks(rows)
    settle_cells(rows, lambda _: None)
    assert time.perf_counter() - start < 20


def test_the_writer_hides_the_smallest_of_several_shown_parts() -> None:
    answers = [
        row("2025", "", _pool({"Zed": 5})),
        row("x-split-2025", "", _pool({"Zed": 3})),
        row("y-split-2025", "", _pool({"Zed": 1})),
        row("z-split-2025", "", _pool({"Zed": None})),
    ]
    hide_cell_leaks(answers)
    zed = [a["payload"]["players"][0]["champions"][0]["games"] for a in answers]
    assert [c["hidden"] for c in zed] == [False, False, True, True]
    assert not _cell_findings(answers)


def test_a_team_record_leaves_wins_but_games_are_many() -> None:
    # 4 games with 2 shown: the 2 others could be wins or losses, 1 win left is not a game
    rows = _record_rows(2, total=4)
    rows[0]["payload"]["record"]["games"]["x"] = 3
    rows[1]["payload"]["head_to_head"]["games"]["x"] = 2
    assert not _cell_findings(rows)


def _season_row(feature: str, team: str, opponent: str, payload: dict) -> dict:
    return {**row("2025", "", payload), "feature": feature, "team": team, "opponent": opponent}


def _record_rows(*meetings: int, total: int) -> list[dict]:
    rows = [_season_row("draft_habits", "a", "", record(total, total, 0))]
    rows += [
        _season_row("matchup", "a", f"o{i}", {"head_to_head": {"games": rate(n)}})
        for i, n in enumerate(meetings)
    ]
    return rows


def test_a_team_record_against_its_head_to_head_games() -> None:
    # 3 games, 2 shown against one opponent: the third is a one-game opponent with no block
    rows = _record_rows(2, total=3)
    assert _cell_findings(rows) == ["draft_habits/a/2025//cells"]
    assert not _cell_findings(_record_rows(2, 2, total=4))
    assert not _cell_findings(_record_rows(2, total=4))


def test_the_writer_hides_the_smallest_head_to_head_part_of_a_team_record() -> None:
    answers = _record_rows(2, total=3)
    hide_cell_leaks(answers)
    assert answers[1]["payload"]["head_to_head"]["games"]["hidden"]
    assert not _cell_findings(answers)


def test_the_writer_hides_the_mirror_matchup_answer_too() -> None:
    rows = _record_rows(2, total=3)
    rows.append(_season_row("matchup", "o0", "a", {"head_to_head": {"games": rate(2)}}))
    answers = rows
    hide_cell_leaks(answers)
    assert answers[1]["payload"]["head_to_head"]["games"]["hidden"]
    assert answers[2]["payload"]["head_to_head"]["games"]["hidden"]


def test_a_range_one_game_off_a_window_it_is_nested_with_is_flagged() -> None:
    counts = {"2026": 11, "2026~patches-16.1-16.2": 10, "old-cup-2025": 10}
    nested = {("2026~patches-16.1-16.2", "2026")}
    assert range_one_off(counts, nested) == {"2026~patches-16.1-16.2"}


def test_a_range_one_game_off_an_unrelated_window_is_not_flagged() -> None:
    counts = {"patches-16.1-16.1": 11, "old-cup-2025": 10}
    assert range_one_off(counts, set()) == set()


def test_of_two_nested_ranges_the_outer_one_goes() -> None:
    counts = {"2026~patches-16.2-16.2": 11, "2026~patches-16.1-16.2": 12}
    nested = {("2026~patches-16.2-16.2", "2026~patches-16.1-16.2")}
    assert range_one_off(counts, nested) == {"2026~patches-16.1-16.2"}


def test_the_scan_compares_only_nested_windows() -> None:
    answers = [
        row("patches-16.1-16.1", "", record(11, 6, 5)),
        row("old-cup-2025", "", record(10, 5, 5)),
    ]
    assert answer_remainders(answers, [], []) == []
    nested = [{"team": "t", "inner": "patches-16.1-16.1", "outer": "old-cup-2025"}]
    assert [f.rule for f in answer_remainders(answers, [], nested)] == ["one_game_remainder"]


def test_a_catalog_missing_a_one_game_event_still_leaves_the_season_remainder() -> None:
    # 2025 has 4 games, its only served event 3: the unserved 1-game event is the remainder
    flagged = window_leaks(windows(all=4, **{"2025": 4, "x-split-2025": 3}))
    assert flagged == [("t", "2025")]


def test_two_separate_one_game_seasons_are_no_finding() -> None:
    # by design: neither season is served, so nothing is published to subtract from (the old
    # writer-side check reported them; the scan never did)
    assert window_leaks(windows(all=2)) == []


def _players_row(window: str, n: int, zed: int) -> dict:
    body = {
        "record": {"games": rate(n), "blue": HIDDEN, "red": HIDDEN},
        "players": [{"games": rate(n), "champions": []}],
    }
    body["players"][0]["champions"] = [{"champion": "Zed", "games": rate(zed)}]
    return {**row(window, "", body), "feature": "players"}


def test_settle_runs_the_passes_in_order() -> None:
    rng = "patches-16.1-16.1"
    answers = [
        _players_row("2026", 5, 5),
        _players_row("a-2026", 2, 2),  # tie with b: the smaller window goes (pass 1)
        _players_row("b-2026", 2, 2),
        _players_row(rng, 4, 4),  # one game off 2026, nested with it: dropped by pass 1 ...
        row("all", "", habits(6, {("blue", True): 6})),  # ... which pass 2 needs to withhold it
        row("all", "game:1", habits(5, {("blue", True): 5})),
        row("2026", "", habits(5, {("blue", True): 4, ("red", True): None})),
        row("2026", "game:1", habits(4, {("blue", True): 4})),
    ]
    tables = {
        "answers": answers,
        "suppressed": [],
        "catalog_windows": [{"team": "t", "window": w, "games": 4} for w in ("2026", rng)],
        "window_aliases": [],
        "window_nesting": [{"team": "t", "inner": rng, "outer": "2026"}],
    }
    served = settle(
        tables,
        {"t": ["2026", "a-2026", "b-2026", rng]},
        {"t": {(rng, "2026")}},
        core=["players"],
    )
    assert served == {"t": ["2026", "a-2026", "b-2026"]}
    assert [(a["feature"], a["window"], a["slice"]) for a in tables["answers"]][:2] == [
        ("players", "2026", ""),
        ("players", "b-2026", ""),
    ]
    assert [m["window"] for m in tables["suppressed"]] == ["a-2026"]  # the range marker is gone
    assert [w["window"] for w in tables["catalog_windows"]] == ["2026"]
    assert tables["window_nesting"] == []
    wins = [a["payload"]["starts"][0]["won"]["hidden"] for a in tables["answers"][2:]]
    assert wins == [
        False,
        True,
        True,
        True,
    ]  # "all" stays, the leaking game slices and 2026 go  # pass 3 ran on the draft habits
    assert not _combo_findings(tables["answers"])


def test_pass_one_drops_the_smaller_window_of_two_equal_events() -> None:
    tables = {
        "answers": [_players_row(w, n, n) for w, n in (("2026", 5), ("b-2026", 2), ("a-2026", 2))],
        "suppressed": [],
    }
    drop_remainder_answers(tables, {})
    assert [a["window"] for a in tables["answers"]] == ["2026", "b-2026"]


def test_a_collided_event_slug_keeps_its_season() -> None:
    names = ["LEC - Spring 2026", "LEC Spring-2026"]
    keys = event_slugs(
        [WindowEntry(value=n, games=3, kind=WindowKind.event) for n in names], {"all", "2026"}
    )
    first, second = sorted(keys.values())
    assert first != second
    # writer: the season over its events leaves one game when the suffixed event is counted
    rows = windows(all=7, **{"2026": 7, first: 3, second: 3})
    assert window_leaks(rows) == [("t", "2026")]
    assert season_leaks({"2026": 7, first: 3, second: 3}) == ["2026"]
    # scan: the same relation read from stored rows
    assert [f.where for f in window_remainders(rows)] == ["t/2026"]
