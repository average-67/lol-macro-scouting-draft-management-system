from collections import Counter
from datetime import timedelta
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence
from lol_draft.evaluate.forecast.strength import Strength
from lol_draft.evaluate.map.maps_wards import MapsWards, departure, pearson
from lol_draft.evaluate.map.side_after_win import AfterWinRed
from lol_draft.schemas.enums import CheckKey
from support.world import START, Side, World

if TYPE_CHECKING:
    from support.world import Open

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def _strength_db(*, favourite_wins: bool) -> World:
    db = World()
    for _ in range(12):
        db.game(Side("a", A5), Side("b", B5))
    for _ in range(8):
        db.game(Side("b", B5), Side("a", A5), winner="red" if favourite_wins else "blue")
    return db


def test_strength_test_scores_the_clear_edge_against_the_blue_side(store: Open) -> None:
    held = Strength().note(store(_strength_db(favourite_wins=True)))
    assert held.key == CheckKey.win_gate
    assert held.evidence == Evidence.repeats
    assert held.hit is not None
    assert held.league is not None
    assert (held.hit.count, held.hit.total) == (10, 10)
    assert (held.league.count, held.league.total) == (2, 10)
    lost = Strength().note(store(_strength_db(favourite_wins=False)))
    assert lost.evidence == Evidence.history


def test_strength_test_with_too_few_games_is_untested(store: Open) -> None:
    db = World()
    db.game(Side("a", A5), Side("b", B5))
    assert Strength().note(store(db)).evidence == Evidence.untested


def test_a_game_that_started_at_the_same_time_does_not_name_the_favourite(store: Open) -> None:
    db = World()
    for i in range(9):
        db.game(Side("a", A5), Side("b", B5), when=START + timedelta(days=i))
    for _ in range(8):
        db.game(Side("a", A5), Side("b", B5), when=START + timedelta(days=9))
    assert Strength().note(store(db)).evidence == Evidence.untested


def _sides_db(*, own_red_after_win: bool) -> World:
    db = World()
    for season, event in ((2025, "LCS 2025 Spring"), (2026, "LCS 2026 Spring")):
        for _ in range(8):
            series = f"{event}-a-{len(db.games)}"
            db.game(Side("a", A5), Side("b", B5), series=series, event=event, season=season)
            second = (
                (Side("b", B5), Side("a", A5))
                if own_red_after_win
                else (Side("a", A5), Side("b", B5))
            )
            db.game(*second, number=2, series=series, event=event, season=season)
            series = f"{event}-c-{len(db.games)}"
            db.game(Side("c", A5), Side("d", B5), series=series, event=event, season=season)
            db.games[-1] |= {"event": event, "season": season}
            db.game(
                Side("c", A5), Side("d", B5), number=2, series=series, event=event, season=season
            )
    return db


def test_after_win_red_test_beats_the_league_rate_when_the_team_repeats(store: Open) -> None:
    note = AfterWinRed().note(store(_sides_db(own_red_after_win=True)))
    assert note.key == CheckKey.after_win_red
    assert note.evidence == Evidence.repeats
    assert note.season == 2026
    assert note.value is not None
    assert note.value > 0
    assert note.baseline is not None
    assert note.score is not None
    assert note.score < note.baseline


def test_after_win_red_test_needs_two_seasons(store: Open) -> None:
    db = World()
    db.game(Side("a", A5), Side("b", B5))
    assert AfterWinRed().note(store(db)).evidence == Evidence.untested


def _ward(x: float, y: float) -> tuple[float, float, int]:
    return (x, y, 300)


def _wards_db() -> World:
    db = World()
    for season, event in ((2025, "LCS 2025 Spring"), (2026, "LCS 2026 Spring")):
        for pair in range(3):
            x = 0.3 + 0.1 * pair
            for _ in range(2):
                db.game(
                    Side(f"t{pair}a", A5, ward_spots=[_ward(x, 0.5)]),
                    Side(f"t{pair}b", B5, ward_spots=[_ward(x, 0.8)]),
                    event=event,
                    season=season,
                )
    return db


def test_maps_wards_test_reads_the_repeat_of_the_departure(store: Open) -> None:
    note = MapsWards().note(store(_wards_db()))
    assert note.key == CheckKey.maps_wards
    assert note.season == 2026
    assert (note.pairs, note.teams) == (6, 6)
    assert note.value is not None
    assert note.value > 0.5
    assert note.evidence == Evidence.estimated


def test_wards_placed_after_the_next_event_began_are_no_history_for_it(store: Open) -> None:
    db = World()
    for pair in range(3):
        for event, day, wards in (("E1", 0, []), ("E2", 5, None), ("E1", 9, None)):
            own, other = (
                [_ward(0.3 + 0.1 * pair, y)] if wards is None else wards for y in (0.5, 0.8)
            )
            when = START + timedelta(days=day)
            db.game(
                Side(f"t{pair}a", A5, ward_spots=own),
                Side(f"t{pair}b", B5, ward_spots=other),
                event=event,
                when=when,
            )
    assert MapsWards().note(store(db)).pairs is None


def test_pearson_and_departure_follow_their_definitions() -> None:
    a, b = {(1, 0): 0.5, (2, 0): 0.3, (3, 0): 0.2}, {(1, 0): 1.0, (2, 0): 0.6, (3, 0): 0.4}
    r = pearson(a, b)
    assert r is not None
    assert abs(r - 1.0) < 1e-9
    assert pearson({(1, 0): 1.0}, {(1, 0): 1.0}) is None
    by_team = {
        "x": Counter({(1, 0): 3, (2, 0): 1}),
        "y": Counter({(1, 0): 1, (2, 0): 1}),
        "z": Counter({(1, 0): 1, (2, 0): 3}),
    }
    out = departure(by_team, "x")
    assert abs(out[(1, 0)] - (0.75 - 1 / 3)) < 1e-9
