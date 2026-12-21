from lol_draft.core.maps import BARON_PIT, DRAGON_PIT, in_zone


def test_atakhan_zone_is_both_river_pits() -> None:
    far = (0.05, 0.95)
    assert in_zone("atakhan", BARON_PIT)
    assert in_zone("atakhan", DRAGON_PIT)
    assert not in_zone("atakhan", far)


def test_dragon_baron_and_grubs_keep_one_pit() -> None:
    assert in_zone("dragon", DRAGON_PIT)
    assert not in_zone("dragon", BARON_PIT)
    assert in_zone("baron", BARON_PIT)
    assert not in_zone("baron", DRAGON_PIT)
    assert in_zone("grubs", BARON_PIT)
    assert not in_zone("grubs", DRAGON_PIT)
