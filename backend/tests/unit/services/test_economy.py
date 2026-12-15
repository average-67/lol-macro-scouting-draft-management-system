from lol_draft.services.economy import gold


def test_gold_shows_each_split_where_the_group_has_a_game() -> None:
    curve = gold(
        [
            {"win": True, "gold_lead": [100, 200]},
            {"win": True, "gold_lead": [200, 300]},
            {"win": False, "gold_lead": [-100, -200]},
            {"win": False, "gold_lead": [-300]},
        ]
    )
    assert curve.wins == [150, 250]
    assert curve.losses == [-200, -200]
    assert curve.games == [4, 3]


def test_gold_reports_win_and_loss_game_counts_at_each_minute() -> None:
    curve = gold(
        [
            {"win": True, "gold_lead": [100, 200]},
            {"win": True, "gold_lead": [200, 300]},
            {"win": False, "gold_lead": [-100]},
        ]
    )

    assert curve.win_games == [2, 2]
    assert curve.loss_games == [1, 0]
