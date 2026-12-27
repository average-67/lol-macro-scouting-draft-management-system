from lol_draft.dao.catalog import roles_of


def test_the_roles_with_a_real_share_of_the_picks_most_first() -> None:
    assert roles_of([(5, "mid"), (90, "top"), (30, "jungle")], "top") == ["top", "jungle"]


def test_without_recent_picks_the_role_it_is_known_for() -> None:
    assert roles_of([], "support") == ["support"]
    assert roles_of([], None) == []
