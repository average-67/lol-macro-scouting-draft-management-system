from lol_draft.ingest.teams import liquipedia_names, rename

NAMES = {"Alpha Sponsor": "Alpha", "TBD-1": "Bravo"}


def tables() -> dict[str, list[dict]]:
    return {
        "names": [
            {"team": "1", "name": "Alpha Sponsor"},
            {"team": "2", "name": "Bravo"},
            {"team": "3", "name": "TBD-1"},
        ],
        "games": [
            {"game": "g1", "blue": "1", "red": "3", "winner": "3", "first_pick_team": "1"},
        ],
        "draft": [{"game": "g1", "team": "3"}],
        "kills": [{"game": "g1", "killer_team": "3", "victim_team": "1"}],
        "players": [],
    }


def test_teams_take_their_liquipedia_names() -> None:
    t = tables()
    rename(t, NAMES)
    assert t["names"] == [{"team": "1", "name": "Alpha"}, {"team": "2", "name": "Bravo"}]


def test_ids_that_end_with_one_name_are_one_team() -> None:
    t = tables()
    rename(t, NAMES)
    assert t["games"][0] == {
        "game": "g1",
        "blue": "1",
        "red": "2",
        "winner": "2",
        "first_pick_team": "1",
    }
    assert t["draft"] == [{"game": "g1", "team": "2"}]
    assert t["kills"] == [{"game": "g1", "killer_team": "2", "victim_team": "1"}]


def test_every_name_maps_to_a_name() -> None:
    names = liquipedia_names()
    assert names
    assert all(k.strip() and v.strip() and v == v.strip() for k, v in names.items())
