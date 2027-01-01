from typing import TYPE_CHECKING, Any

from lol_draft.evaluate.base.tries import Tries
from lol_draft.evaluate.draft.plain_lists import any_role_list
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.draft.replies import Book, after_list

if TYPE_CHECKING:
    from lol_draft.evaluate.draft.played import Played
    from lol_draft.schemas.checks.evaluation import TestNote
    from lol_draft.services.draft.lists.scoring import Drafter
    from lol_draft.services.draft.situation import Situation

KEY_OF = {"pick": CheckKey.pick_reply, "action": CheckKey.ban_shield}


class ReplyHits:
    def __init__(self) -> None:
        self.book = Book()
        self.tries = {rule: Tries() for rule in KEY_OF}

    def play(self, draft: list[dict[str, Any]]) -> None:
        self.book.play(draft)

    def score(self, drafter: Drafter, played: Played, i: int, s: Situation) -> None:
        actual = played.draft[i]["champion"]
        if not actual:
            return
        before = [(a["kind"], a["team"], a["champion"]) for a in played.draft[:i]]
        likely = drafter.any_role(s)
        usual = any_role_list(drafter.c, s.team, drafter.open_roles(s, s.team), s.gone)
        for rule, tries in self.tries.items():
            if shown := after_list(self.book, likely, s.team, rule, before):
                ours = actual in {x.champion for x in shown}
                tries.add(played.season, played.series, ours=ours, guess=actual in usual)

    def notes(self) -> list[TestNote]:
        return [tries.note(KEY_OF[rule]) for rule, tries in self.tries.items()]
