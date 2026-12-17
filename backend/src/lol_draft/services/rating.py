from lol_draft.core.evidence import Evidence, Rate
from lol_draft.core.rating import Ratings, band_of
from lol_draft.core.rules import SERVED
from lol_draft.schemas.enums import CheckKey, Unit
from lol_draft.schemas.rating import WinEstimate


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
        evidence=SERVED[CheckKey.win_estimate],
        test=CheckKey.win_estimate,
        as_blue=round(as_blue, 3),
        as_red=round(as_red, 3),
        band_as_blue=band_of(as_blue),
        band_as_red=band_of(as_red),
        ready=True,
        draft_adds=SERVED[CheckKey.win_draft],
        records={
            names[t]: Rate(x=ratings.wins[t], n=ratings.games[t], unit=Unit.games)
            for t in (team, opponent)
        },
    )
