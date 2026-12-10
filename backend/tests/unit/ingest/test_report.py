from lol_draft.ingest.report import fearless_repeats


def _pick(game: str, team: str, champion: str) -> dict[str, str]:
    return {"game": game, "kind": "pick", "team": team, "champion": champion}


GAMES = [
    {"game": "g1", "series": "s1", "game_number": 1},
    {"game": "g2", "series": "s1", "game_number": 2},
    {"game": "g3", "series": "s2", "game_number": 1},
]


def test_fearless_repeat_counts_a_champion_picked_again_in_the_same_series() -> None:
    draft = [_pick("g1", "A", "Ahri"), _pick("g2", "B", "Ahri")]
    assert fearless_repeats(GAMES, draft) == 1


def test_fearless_repeat_ignores_other_series_and_bans() -> None:
    draft = [
        _pick("g1", "A", "Ahri"),
        _pick("g3", "A", "Ahri"),
        {"game": "g2", "kind": "ban", "team": "B", "champion": "Ahri"},
    ]
    assert fearless_repeats(GAMES, draft) == 0
