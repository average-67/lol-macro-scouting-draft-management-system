from datetime import UTC, datetime, timedelta

from grid_loader.read.feed.events import Farm, GameFeed
from grid_loader.read.models import Player
from grid_loader.read.roles import ROLES, Played, RoleHistory, role_until_then, roles_of

START = datetime(2026, 1, 1, tzinfo=UTC)
SPOTS = ((1500, 12500), (4000, 7500), (7300, 7500), (12500, 1500), (12300, 1700))
FARM = ((40, 0), (2, 45), (45, 0), (50, 0), (10, 0))


def _feed() -> GameFeed:
    feed = GameFeed()
    for role, spot, (minions, monsters) in zip(ROLES, SPOTS, FARM, strict=True):
        feed.farm[role] = [Farm(600, minions, monsters)]
        feed.levels[role] = {2: 60, 7: 500}
        for t in range(0, 601, 5):
            feed.tracks[role].place(t, spot)
    return feed


def _usual(*roles: str | None, days: int = 1) -> list[str | None]:
    games = [Played("p", "LCS", START + timedelta(days=days * i), r) for i, r in enumerate(roles)]
    return role_until_then(games)


def test_farm_and_places_of_the_first_minutes_tell_the_roles() -> None:
    assert roles_of(list(reversed(ROLES)), _feed()) == {role: role for role in ROLES}


def test_a_team_without_five_players_gets_no_roles() -> None:
    assert roles_of(["top", "mid"], _feed()) == {}


def test_a_player_has_the_usual_role_of_the_event_until_that_game() -> None:
    assert _usual("mid", "mid", "support", None) == ["mid", "mid", "mid", "mid"]
    assert _usual("top", "mid", "mid") == ["top", "mid", "mid"]
    assert _usual(None, "mid") == [None, "mid"]


def test_games_of_the_same_moment_do_not_count_for_each_other() -> None:
    assert _usual("top", "mid", days=0) == ["top", "mid"]


def test_earlier_picks_seat_a_team_without_a_feed() -> None:
    history = RoleHistory()
    for role in ROLES:
        history.add(Player(f"player {role}", "t", None, f"champion {role}", role))
    team = [Player(f"player {r}", "t", None, f"champion {r}") for r in reversed(ROLES)]
    history.seat(team)
    assert [p.role for p in team] == list(reversed(ROLES))
