from typing import Any

import pytest

from lol_draft.services.windows.league import LeagueGames, games_in

GAMES: list[dict[str, Any]] = [
    {"game": 17, "season": "2026", "event_key": "spring-26", "patch": "16.2"},
    {"game": 23, "season": "2026", "event_key": "spring-26", "patch": "16.10"},
    {"game": 42, "season": "2026", "event_key": "summer-26", "patch": "16.1"},
    {"game": 88, "season": "2025", "event_key": "winter-25", "patch": "16.11"},
    {"game": 103, "season": "2026", "event_key": "off-patch", "patch": None},
    {"game": 140, "season": None, "event_key": "event-without-season", "patch": "16.5"},
]


@pytest.mark.parametrize(
    ("key", "expected"),
    [
        ("all", frozenset({17, 23, 42, 88, 103, 140})),
        ("2026", frozenset({17, 23, 42, 103})),
        ("spring-26", frozenset({17, 23})),
        ("event-without-season", frozenset({140})),
        ("patches-16.2-16.10", frozenset({17, 23, 140})),
        ("2026~patches-16.2-16.10", frozenset({17, 23})),
        ("2027", frozenset()),
    ],
)
def test_league_mask_matches_games_in(key: str, expected: frozenset[int]) -> None:
    matched = games_in(GAMES, key)
    mask = LeagueGames(GAMES).mask(key)

    assert matched == expected
    assert {position for position in range(len(GAMES)) if mask & (1 << position)} == {
        position for position, game in enumerate(GAMES) if game["game"] in matched
    }
