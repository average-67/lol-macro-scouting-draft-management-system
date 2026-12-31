from lol_draft.services.matches.rows import latest_home


def test_latest_home_skips_a_cross_conference_game_unless_it_is_all_there_is() -> None:
    rows = [
        {"league": "LTA North", "season": 2026},
        {"league": "LTA Cross-Conference", "season": 2026},
    ]
    assert latest_home(rows)["league"] == "LTA North"
    assert latest_home(rows[1:])["league"] == "LTA Cross-Conference"
