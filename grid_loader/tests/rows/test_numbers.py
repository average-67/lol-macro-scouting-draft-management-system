from datetime import UTC, datetime

from grid_loader.read.models import Game, Player, Team
from grid_loader.rows.identity import SeenTeam, real_names, same_players, squads
from grid_loader.rows.numbers import Numbers


def _day(month: int) -> datetime:
    return datetime(2026, month, 1, tzinfo=UTC)


def _team(grid_id: str, name: str, first: int, last: int) -> SeenTeam:
    return SeenTeam(grid_id, name, _day(first), _day(last), is_tracked=False)


def _game(grid_id: str, team: str, *players: tuple[str, str]) -> Game:
    return Game(
        grid_id=grid_id,
        match=grid_id,
        number=1,
        event="LCS - Spring 2026",
        stage=None,
        patch=None,
        started_at=_day(1),
        is_hackathon=False,
        teams=[Team("t", team, "blue", is_winner=True)],
        players=[Player(pid, "t", name, "Ahri") for pid, name in players],
    )


def test_a_known_thing_keeps_its_number_and_a_new_one_gets_the_next() -> None:
    numbers = Numbers([("team", "a", 1), ("team", "b", 2)])
    assert numbers.assign("team", {"a": "a", "b": "b", "c": "c"}) == {"a": 1, "b": 2, "c": 3}
    assert numbers.unsaved() == [("team", "c", 3)]


def test_two_ids_that_turn_out_to_be_one_share_the_smaller_number() -> None:
    numbers = Numbers([("team", "a", 1), ("team", "b", 2)])
    assert numbers.assign("team", {"a": "same", "b": "same"}) == {"a": 1, "b": 1}


def test_when_one_thing_falls_apart_the_smallest_id_keeps_the_number() -> None:
    numbers = Numbers([("team", "a", 1), ("team", "b", 1)])
    assert numbers.assign("team", {"a": "one", "b": "two"}) == {"a": 1, "b": 2}


def test_one_club_with_two_ids_one_after_the_other_is_one_team() -> None:
    teams = {t.grid_id: t for t in (_team("1", "Blue", 1, 3), _team("2", "Blue", 4, 6))}
    assert squads(teams) == {"1": "blue", "2": "blue"}


def test_two_squads_that_play_in_the_same_time_are_two_teams() -> None:
    teams = {t.grid_id: t for t in (_team("1", "Blue", 1, 5), _team("2", "Blue", 4, 6))}
    assert squads(teams) == {"1": "blue", "2": "blue 1"}


def test_a_player_with_two_ids_is_one_unless_both_played_one_game() -> None:
    apart = [_game("g1", "Blue", ("1", "Ann")), _game("g2", "Blue", ("2", "ann"))]
    assert same_players(apart) == {"1": "1", "2": "1"}
    together = [*apart, _game("g3", "Blue", ("1", "Ann"), ("2", "Ann"))]
    assert same_players(together) == {"1": "1", "2": "2"}


def test_a_borrowed_account_gets_the_name_of_its_player() -> None:
    game = _game("g", "G2 Esports", ("1", "LECTest1"))
    real_names([game])
    assert game.players[0].name == "BrokenBlade"
