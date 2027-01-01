from lol_draft.core.rules import ACCURACY_OF
from lol_draft.services.matchup import flags


def test_every_flag_kind_is_an_accuracy_kind() -> None:
    assert flags.HELD
    assert set(ACCURACY_OF.values()) >= flags.HELD
