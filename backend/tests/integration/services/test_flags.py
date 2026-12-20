from lol_draft.core.rules import ACCURACY_OF
from lol_draft.schemas.enums import AccuracyKind
from lol_draft.services import flags


def test_every_flag_kind_is_an_accuracy_kind() -> None:
    assert flags.HELD
    assert not {AccuracyKind.protect, AccuracyKind.ban_line} & flags.HELD  # failed: records
    assert set(ACCURACY_OF.values()) >= flags.HELD
