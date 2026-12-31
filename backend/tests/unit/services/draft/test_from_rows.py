from collections import Counter

from lol_draft.services.draft.lists.counters import Counters


def test_from_rows_groups_rows_by_key_and_keeps_missing_keys_out() -> None:
    dao = Counters.from_rows(
        {
            "pairs": [
                {"mate": "a", "role": "top", "champion": "Ahri", "k": 3},
                {"mate": "a", "role": "mid", "champion": "Zed", "k": 2},
            ],
            "role_answers": [{"role": "top", "enemy": "Ahri", "champion": "Zed", "k": 4}],
            "team_draft": [
                {
                    "team": "t",
                    "kind": "pick",
                    "phase": 1,
                    "role": "top",
                    "champion": "Ahri",
                    "k": 5,
                    "games": 9,
                },
                {
                    "team": "t",
                    "kind": "pick",
                    "phase": 1,
                    "role": "mid",
                    "champion": "Zed",
                    "k": 2,
                    "games": 9,
                },
                {
                    "team": "t",
                    "kind": "ban",
                    "phase": 1,
                    "role": None,
                    "champion": "Lux",
                    "k": 1,
                    "games": 8,
                },
            ],
        }
    )
    assert dao.pairs("a") == Counter({("Ahri", "top"): 3, ("Zed", "mid"): 2})
    assert dao.answers("top", "Ahri") == Counter({"Zed": 4})
    assert dao.team_picks_in("t", 1) == (Counter({("Ahri", "top"): 5, ("Zed", "mid"): 2}), 9)
    assert dao.team_bans_in("t", 1) == (Counter({"Lux": 1}), 8)
    assert dao.pairs("none") == Counter()
