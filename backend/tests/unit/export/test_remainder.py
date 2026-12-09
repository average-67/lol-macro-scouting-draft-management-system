from typing import cast

import pytest

from lol_draft.export.build import _no_single_games
from lol_draft.export.check import answer_remainders, payload, window_remainders


def rate(n: int) -> dict:
    return {"x": 0, "n": n, "unit": "games", "hidden": False}


def record(total: int, blue: int, red: int) -> dict:
    return {"record": {"games": rate(total), "blue": rate(blue), "red": rate(red)}}


def row(window: str, slice_: str, payload: dict) -> dict:
    return {
        "feature": "draft_habits",
        "team": "t",
        "window": window,
        "opponent": "",
        "slice": slice_,
        "payload": payload,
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
    assert [f.rule for f in answer_remainders(rows)] == ["one_game_remainder"]


def test_season_game_slice_against_its_events() -> None:
    rows = [
        row("2025", "game:3", record(3, 2, 1)),
        row("x-split-2025", "game:3", record(2, 1, 1)),
    ]
    assert [f.rule for f in answer_remainders(rows)] == ["one_game_remainder"]


def test_matchup_game_numbers_against_the_rival_record() -> None:
    payload = {
        "strength": {"season": 2025, "records": {"opponent": rate(3)}},
        "side_by_game": [{"game_number": 1, "side": rate(2), "first_pick": rate(2)}],
    }
    matchup_row = row("2025", "", payload)
    matchup_row.update(feature="matchup", opponent="opponent")

    assert [f.rule for f in answer_remainders([matchup_row])] == ["one_game_remainder"]


def test_blue_and_red_against_their_total() -> None:
    hidden = {"x": 0, "n": 0, "unit": "games", "hidden": True}
    payload = {"record": {"games": rate(5), "blue": rate(4), "red": hidden}}
    assert [f.rule for f in answer_remainders([row("all", "", payload)])] == ["one_game_remainder"]


def test_the_writer_hides_the_side_parts_of_a_record_that_leaves_one_game() -> None:
    out = cast("dict", _no_single_games(record(5, 4, 1)))["record"]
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
