from typing import TYPE_CHECKING

from lol_draft.core.draft.strength import draft_chance
from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.rules import SERVED
from lol_draft.schemas.enums import CheckKey
from lol_draft.schemas.matchup.rating import WinEstimate

if TYPE_CHECKING:
    from lol_draft.core.numbers.rating import Ratings


def estimate(
    ratings: Ratings,
    team: str,
    opponent: str,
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
        records={t: Share(count=ratings.wins[t], total=ratings.games[t]) for t in (team, opponent)},
    )
