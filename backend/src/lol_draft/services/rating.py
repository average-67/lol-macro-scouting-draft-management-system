from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence, Share
from lol_draft.core.rules import SERVED
from lol_draft.schemas.enums import CheckKey
from lol_draft.schemas.rating import WinEstimate

if TYPE_CHECKING:
    from lol_draft.core.rating import Ratings


# `names`: team key -> the key the answer shows; none until both teams have READY rated games or if
# the evaluation did not find the estimate calibrated (SERVED); 2026 hold-out: under READY games no
# Brier gain (+0.004 [-0.021, +0.028], 46 games), from READY +0.026 [+0.012, +0.039] (393 games)
def estimate(
    ratings: Ratings, team: str, opponent: str, names: dict[str, str]
) -> WinEstimate | None:
    if SERVED[CheckKey.win_estimate] != Evidence.estimated or not ratings.ready(team, opponent):
        return None
    as_blue = ratings.p_blue(team, opponent)
    as_red = 1 - ratings.p_blue(opponent, team)
    return WinEstimate(
        blue=round(as_blue * 100),
        red=round(as_red * 100),
        records={
            names[t]: Share(count=ratings.wins[t], total=ratings.games[t]) for t in (team, opponent)
        },
    )
