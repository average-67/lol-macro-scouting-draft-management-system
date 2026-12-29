from lol_draft.ingest.players import join_players


def test_a_named_account_is_the_player_who_used_it() -> None:
    def seat(team: str, player: str, name: str, *, placeholder: bool = False) -> dict:
        return {"team": team, "player": player, "name": name, "placeholder": placeholder}

    rows = {
        "players": [
            seat("1", "5", "BrokenBlade"),
            seat("1", "9", "LECTest1", placeholder=True),
            seat("2", "8", "LECTest1", placeholder=True),
        ],
        "kills": [{"killer": "9", "victim": "8", "assists": ["9", "7"]}],
        "level_ups": [{"player": "9"}],
    }
    join_players(rows, [{"team": "1", "name": "G2 Esports"}, {"team": "2", "name": "Other"}])
    assert rows["players"] == [
        seat("1", "5", "BrokenBlade"),
        seat("1", "5", "BrokenBlade"),
        seat("2", "8", "LECTest1", placeholder=True),
    ]
    assert rows["kills"] == [{"killer": "5", "victim": "8", "assists": ["5", "7"]}]
    assert rows["level_ups"] == [{"player": "5"}]
