from collections import Counter
from typing import TYPE_CHECKING

from lol_draft.core.draft import decayed_pool
from lol_draft.schemas.enums import EvalKind, Scope
from lol_draft.services.draft.next_game import INSTEAD, open_picks

if TYPE_CHECKING:
    from lol_draft.evaluate.draft_score import Score
    from lol_draft.evaluate.played import Played
    from lol_draft.services.draft.scoring import Drafter
    from lol_draft.services.draft.situation import Seat


# each pick by a player with a pool champion already locked, banned or picked at that step,
# against the 3 shown for the player and against the league's 3 most picked open in the role
def score_instead(
    drafter: Drafter, played: Played, seats: dict[str, dict[str, Seat]], score: Score
) -> None:
    gone = set(played.locked)
    key = (played.season, EvalKind.instead_in_list, 0, Scope.all, INSTEAD)
    for a in played.draft:
        seat = seats.get(a["team"], {}).get(a["role"] or "")
        pool = decayed_pool(played.history.get(seat.player, ())) if seat else set()
        if seat and a["kind"] == "pick" and a["champion"] and a["role"] and gone & pool:
            shown = open_picks(drafter.c, seat.player, a["role"], gone, INSTEAD)
            meta = drafter.c.role_meta().get(a["role"], Counter())
            league = [c for c, _ in meta.most_common() if c not in gone][:INSTEAD]
            score.add(key, hit=a["champion"] in shown, game=a["game"], base=a["champion"] in league)
        if a["champion"]:
            gone.add(a["champion"])
