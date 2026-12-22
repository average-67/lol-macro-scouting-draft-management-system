from collections import Counter
from datetime import timedelta
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence
from lol_draft.evaluate.maps_wards import departure, maps_wards_test, pearson
from lol_draft.evaluate.side_after_win import after_win_red_test
from lol_draft.evaluate.strength import strength_test
from lol_draft.schemas.enums import CheckKey
from support.build_db import START, BuildDb, Side

if TYPE_CHECKING:
    from pathlib import Path

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def _strength_db(*, favourite_wins: bool) -> BuildDb:
    db = BuildDb()
    for _ in range(12):  # a is 12-0, b is 0-12 before the called games
        db.game(Side("a", A5), Side("b", B5))
    for _ in range(8):
        db.game(Side("b", B5), Side("a", A5), winner="red" if favourite_wins else "blue")
    return db


def test_strength_test_scores_the_clear_edge_against_the_blue_side(tmp_path: Path) -> None:
    held = strength_test(_strength_db(favourite_wins=True).write(tmp_path / "held.duckdb"))
    assert held.key == CheckKey.win_gate
    assert held.evidence == Evidence.repeats
    # games 11-12 and the 8 after: the favourite won all, blue won games 11-12 only
    assert held.hit is not None
    assert held.league is not None
    assert (held.hit.count, held.hit.total) == (10, 10)
    assert (held.league.count, held.league.total) == (2, 10)
    lost = strength_test(_strength_db(favourite_wins=False).write(tmp_path / "lost.duckdb"))
    assert lost.evidence == Evidence.history


def test_strength_test_with_too_few_games_is_untested(tmp_path: Path) -> None:
    db = BuildDb()
    db.game(Side("a", A5), Side("b", B5))
    assert strength_test(db.write(tmp_path / "b.duckdb")).evidence == Evidence.untested


def test_a_game_that_started_at_the_same_time_does_not_name_the_favourite(tmp_path: Path) -> None:
    db = BuildDb()
    for i in range(9):  # one game short of a call
        db.game(Side("a", A5), Side("b", B5), when=START + timedelta(days=i))
    for _ in range(8):
        db.game(Side("a", A5), Side("b", B5), when=START + timedelta(days=9))
    assert strength_test(db.write(tmp_path / "t.duckdb")).evidence == Evidence.untested


def _sides_db(*, own_red_after_win: bool) -> BuildDb:
    db = BuildDb()
    for season, event in ((2025, "LCS 2025 Spring"), (2026, "LCS 2026 Spring")):
        for _ in range(8):
            # a wins game 1 on blue and is red in game 2: after a win, red every time
            series = f"{event}-a-{len(db.games)}"
            db.game(Side("a", A5), Side("b", B5), series=series, event=event, season=season)
            second = (
                (Side("b", B5), Side("a", A5))
                if own_red_after_win
                else (Side("a", A5), Side("b", B5))
            )
            db.game(*second, number=2, series=series, event=event, season=season)
            # c wins game 1 and stays on blue: the league after a win is blue
            series = f"{event}-c-{len(db.games)}"
            db.game(Side("c", A5), Side("d", B5), series=series, event=event, season=season)
            db.games[-1] |= {"event": event, "season": season}
            db.game(
                Side("c", A5), Side("d", B5), number=2, series=series, event=event, season=season
            )
    return db


def test_after_win_red_test_beats_the_league_rate_when_the_team_repeats(tmp_path: Path) -> None:
    note = after_win_red_test(_sides_db(own_red_after_win=True).write(tmp_path / "w.duckdb"))
    assert note.key == CheckKey.after_win_red
    assert note.evidence == Evidence.repeats
    assert note.season == 2026
    assert note.value is not None
    assert note.value > 0
    assert note.baseline is not None
    assert note.score is not None
    assert note.score < note.baseline


def test_after_win_red_test_needs_two_seasons(tmp_path: Path) -> None:
    db = BuildDb()
    db.game(Side("a", A5), Side("b", B5))
    assert after_win_red_test(db.write(tmp_path / "s.duckdb")).evidence == Evidence.untested


def _ward(x: float, y: float) -> dict:
    return {"t": 300, "x": x, "y": y, "player": None, "assists": []}


def _wards_db() -> BuildDb:
    db = BuildDb()
    for season, event in ((2025, "LCS 2025 Spring"), (2026, "LCS 2026 Spring")):
        for pair in range(3):  # each team keeps its own spot from one event to the next
            x = 0.3 + 0.1 * pair
            for _ in range(2):
                db.game(
                    Side(f"t{pair}a", A5, extra={"ward_spots": [_ward(x, 0.5)]}),
                    Side(f"t{pair}b", B5, extra={"ward_spots": [_ward(x, 0.8)]}),
                    event=event,
                    season=season,
                )
    return db


def test_maps_wards_test_reads_the_repeat_of_the_departure(tmp_path: Path) -> None:
    note = maps_wards_test(_wards_db().write(tmp_path / "m.duckdb"))
    assert note.key == CheckKey.maps_wards
    assert note.season == 2026
    assert (note.pairs, note.teams) == (6, 6)
    assert note.value is not None
    assert note.value > 0.5
    assert note.evidence == Evidence.estimated


# the wards of the first event are all from after the second one began
def test_wards_placed_after_the_next_event_began_are_no_history_for_it(tmp_path: Path) -> None:
    db = BuildDb()
    for pair in range(3):
        for event, day, wards in (("E1", 0, []), ("E2", 5, None), ("E1", 9, None)):
            own, other = (
                {"ward_spots": [_ward(0.3 + 0.1 * pair, y)] if wards is None else wards}
                for y in (0.5, 0.8)
            )
            when = START + timedelta(days=day)
            db.game(
                Side(f"t{pair}a", A5, extra=own),
                Side(f"t{pair}b", B5, extra=other),
                event=event,
                when=when,
            )
    assert maps_wards_test(db.write(tmp_path / "o.duckdb")).pairs is None


def test_pearson_and_departure_follow_their_definitions() -> None:
    a, b = {(1, 0): 0.5, (2, 0): 0.3, (3, 0): 0.2}, {(1, 0): 1.0, (2, 0): 0.6, (3, 0): 0.4}
    r = pearson(a, b)
    assert r is not None
    assert abs(r - 1.0) < 1e-9
    assert pearson({(1, 0): 1.0}, {(1, 0): 1.0}) is None  # under three cells
    by_team = {
        "x": Counter({(1, 0): 3, (2, 0): 1}),
        "y": Counter({(1, 0): 1, (2, 0): 1}),
        "z": Counter({(1, 0): 1, (2, 0): 3}),
    }
    out = departure(by_team, "x")
    assert abs(out[(1, 0)] - (0.75 - 1 / 3)) < 1e-9  # the team itself is out of the league share
