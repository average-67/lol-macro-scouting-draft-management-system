from typing import TYPE_CHECKING

from lol_draft.core.draft_strength import draft_chance
from lol_draft.core.evidence import Evidence, Share
from lol_draft.core.rules import SERVED
from lol_draft.schemas.enums import CheckKey
from lol_draft.schemas.rating import WinEstimate

if TYPE_CHECKING:
    from lol_draft.core.rating import Ratings


# `names`: team key -> the key the answer shows; none until both teams have READY rated games or if
# the evaluation did not find the estimate calibrated (SERVED); 2026 hold-out: under READY games no
# Brier gain (+0.004 [-0.021, +0.028], 46 games), from READY +0.026 [+0.012, +0.039] (393 games)
# `draft`: (weight, gap), the gap the team's draft strength minus the opponent's (0, 0: none)
def estimate(
    ratings: Ratings,
    team: str,
    opponent: str,
    names: dict[str, str],
    draft: tuple[float, float] = (0.0, 0.0),
) -> WinEstimate | None:
    if SERVED[CheckKey.win_estimate] != Evidence.estimated or not ratings.ready(team, opponent):
        return None
    weight, gap = draft
    as_blue = draft_chance(ratings.p_blue(team, opponent), weight, gap)
    as_red = 1 - draft_chance(ratings.p_blue(opponent, team), weight, -gap)
    return WinEstimate(
        chance=round((as_blue + as_red) * 50),
        blue=round(as_blue * 100),
        red=round(as_red * 100),
        records={
            names[t]: Share(count=ratings.wins[t], total=ratings.games[t]) for t in (team, opponent)
        },
    )
