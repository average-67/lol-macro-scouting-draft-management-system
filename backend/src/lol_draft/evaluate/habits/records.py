from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.dao.reads.checks import records_equal
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import CheckKey

if TYPE_CHECKING:
    from lol_draft.dao.store import Store


class Records(NoteStudy):
    name = "match_history"

    def note(self, store: Store) -> TestNote:
        equal = records_equal(store)
        key = CheckKey.match_history
        if not equal:
            return TestNote(key=key, evidence=Evidence.untested)
        return TestNote(
            key=key, evidence=Evidence.history, hit=Share(count=sum(equal), total=len(equal))
        )
