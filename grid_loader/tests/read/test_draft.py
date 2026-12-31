from grid_loader.read.draft import FIRST, ORDER, with_missed_bans
from grid_loader.read.models import DraftStep


def _full() -> list[DraftStep]:
    return [
        DraftStep(kind, "blue" if turn == FIRST else "red", f"champion {i}")
        for i, (kind, turn) in enumerate(ORDER)
    ]


def test_a_ban_that_was_not_made_is_put_back_without_a_champion() -> None:
    steps = _full()
    without = steps[:3] + steps[4:]
    assert with_missed_bans(without) == [*steps[:3], DraftStep("ban", "red", None), *steps[4:]]


def test_a_draft_that_does_not_fit_stays_as_it_is() -> None:
    steps = _full()
    assert with_missed_bans(steps) == steps
    without_a_pick = steps[:8] + steps[9:]
    assert with_missed_bans(without_a_pick) == without_a_pick
