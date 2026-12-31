from lol_draft.services.game.objectives import outer_plates


def test_outer_plates_count_the_outer_turrets_before_14_00_in_both_feed_names() -> None:
    plates = ["top:300", "bot1:700", "mid:900", "top2:300", "bot3:500", "mid1:839", "mid1:840"]
    assert outer_plates(plates) == 3
    assert outer_plates([]) == 0
    assert outer_plates(None) == 0
