from collections import Counter
from datetime import timedelta
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence
from lol_draft.evaluate.forecast.strength import Strength
from lol_draft.evaluate.map.maps import Cells, above_league, spot_note, spot_tries
from lol_draft.evaluate.map.sides import AfterLossFirstPick, SideByGame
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


def _series_db(*, first_pick_again: bool) -> World:
    db = World()
    for i in range(40):
        for blue, red, picks in (("a", "b", "blue"), ("c", "d", "red")):
            series = f"{blue}-{i}"
            sides = Side(blue, A5), Side(red, B5)
            db.game(*sides, series=series)
            again = picks if first_pick_again else ("red" if i % 2 else "blue")
            db.game(*sides, number=2, series=series, first_pick=again)
    return db


def test_first_pick_after_a_loss_beats_the_league_when_each_team_keeps_its_own(
    store: Open,
) -> None:
    held = AfterLossFirstPick().note(store(_series_db(first_pick_again=True)))
    assert held.key == CheckKey.after_loss_first_pick
    assert held.hit is not None
    assert held.league is not None
    assert held.hit.count > held.league.count
    assert held.evidence == Evidence.repeats
    assert (
        AfterLossFirstPick().note(store(_series_db(first_pick_again=False))).evidence
        != Evidence.repeats
    )


def test_side_by_game_needs_a_side_the_team_took_before(store: Open) -> None:
    db = World()
    db.game(Side("a", A5), Side("b", B5))
    assert SideByGame().note(store(db)).evidence == Evidence.untested


def test_only_cells_above_the_other_teams_of_the_league_are_named() -> None:
    own, inside, league = Cells(), Cells(), Cells()
    for held in (own, inside, league):
        held.add(Counter({1: 3, 2: 1}))
    league.add(Counter({1: 1, 2: 3}))
    top, others = above_league(own, league, inside)
    assert top == [1]
    assert others == Counter({2: 3, 1: 1})


def test_spots_a_team_keeps_above_its_league_are_counted_in_its_next_game() -> None:
    rows: list[dict] = []
    spots: dict[tuple[int, str], Counter[int]] = {}
    for game in range(12):
        for team, cell in (("a", 1), ("b", 2)):
            rows.append(
                {"game": game, "team": team, "league": "L", "series": game, "started_at": game}
            )
            spots[game, team] = Counter({cell: 4})
    note = spot_note(CheckKey.maps_kills, spot_tries(rows, spots))
    assert note.evidence == Evidence.repeats
    assert note.hit is not None
    assert note.league is not None
    assert (note.hit.count, note.hit.total, note.league.count) == (56, 56, 0)


def test_a_game_of_the_same_start_is_no_history_for_the_spots() -> None:
    rows = [
        {"game": g, "team": t, "league": "L", "series": g, "started_at": 0}
        for g in range(12)
        for t in ("a", "b")
    ]
    spots = {(g, t): Counter({1: 1}) for g in range(12) for t in ("a", "b")}
    assert spot_tries(rows, spots) == {}
