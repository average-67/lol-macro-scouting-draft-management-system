from lol_draft.core.draft import comfort_pools, decayed_pool


def test_a_recent_pair_is_in_the_pool_and_a_single_game_is_not() -> None:
    assert decayed_pool(["Ahri", "Zed", "Zed"]) == {"Zed"}  # 1 + 0.97 = 1.97
    assert decayed_pool(["Ahri"]) == set()


def test_old_games_fade_below_the_threshold() -> None:
    old = ["Zed"] * 3 + ["Ahri"] * 60  # Zed: 3 games, 60+ games ago, 0.125 each
    assert decayed_pool(old) == {"Ahri"}


def test_three_games_fifteen_back_still_count() -> None:
    assert decayed_pool(["Zed"] * 3 + ["Ahri"] * 15) == {"Zed", "Ahri"}  # about 1.76
    assert decayed_pool(["Zed"] * 3 + ["Ahri"] * 22) == {"Ahri"}  # about 1.4


def test_only_the_games_handed_in_count_so_a_later_game_cannot_leak() -> None:
    history = ["Zed", "Ahri", "Zed", "Zed"]
    assert decayed_pool(history[:2]) == set()
    assert decayed_pool(history[:3]) == {"Zed"}  # 0.5^(2/20) + 1 = 1.93
    assert decayed_pool(history[:1]) == set()


def test_one_builder_for_every_player_and_no_empty_pools() -> None:
    plays = [("a", "Zed"), ("a", "Zed"), ("b", "Ahri"), ("a", None)]
    assert comfort_pools(plays) == {"a": {"Zed"}}
