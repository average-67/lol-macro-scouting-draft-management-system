import pytest

from lol_draft.services.economy import gold


@pytest.mark.parametrize("majority_won", [True, False], ids=["one-loss", "one-win"])
def test_gold_hides_both_means_when_one_game_could_be_recovered(*, majority_won: bool) -> None:
    curve = gold(
        [
            {"win": majority_won, "gold_lead": [100, 100]},
            {"win": majority_won, "gold_lead": [200, 200]},
            {"win": majority_won, "gold_lead": [300, 300]},
            {"win": not majority_won, "gold_lead": [-400]},
        ]
    )
    assert curve.lead == [50, 200]
    assert curve.games == [4, 3]
    majority = curve.wins[0] if majority_won else curve.losses[0]
    assert majority is None, f"single game's lead: {curve.lead[0] * curve.games[0] - majority * 3}"
    assert curve.wins == curve.losses == [None, None]


def test_gold_shows_the_split_only_for_minutes_both_groups_reached_the_floor() -> None:
    curve = gold(
        [
            {"win": True, "gold_lead": [100, 200]},
            {"win": True, "gold_lead": [200, 300]},
            {"win": False, "gold_lead": [-100, -200]},
            {"win": False, "gold_lead": [-300]},
        ]
    )
    assert curve.wins == [150, None]
    assert curve.losses == [-200, None]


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
