from collections import Counter
from typing import TYPE_CHECKING

from lol_draft.schemas.enums import EvalKind, Scope
from lol_draft.services.draft.next_game import SHORTLIST, next_game

if TYPE_CHECKING:
    from lol_draft.evaluate.draft_score import Score
    from lol_draft.evaluate.played import Played
    from lol_draft.services.draft.scoring import Drafter


# game 2 on: each pick of a team against the 10 shown for its role from the previous game's
# lineup, and against that player's 10 most-played champions still open
def score_next_game(drafter: Drafter, played: Played, score: Score) -> None:
    game = played.draft[0]["game"]
    key = (played.season, EvalKind.next_game_in_list, 0, Scope.all, SHORTLIST)
    for team, seats in played.previous.items():
        if not played.locked:
            return
        shown = {
            p.role: p.champions
            for p in next_game(drafter.c, {r: s.handle for r, s in seats.items()}, played.locked)
        }
        usual = {}
        for role, seat in seats.items():
            plays = Counter(seat.history)
            open_ = [c for c in plays if c not in played.locked]
            usual[role] = sorted(open_, key=lambda c: (-plays[c], c))[:SHORTLIST]
        for a in played.draft:
            if a["team"] == team and a["kind"] == "pick" and a["role"] in shown:
                score.add(
                    key,
                    hit=a["champion"] in shown[a["role"]],
                    game=game,
                    base=a["champion"] in usual[a["role"]],
                )
