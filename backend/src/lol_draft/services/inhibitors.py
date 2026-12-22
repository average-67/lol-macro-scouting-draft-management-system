from statistics import median
from typing import TYPE_CHECKING, Any

from lol_draft.core.evidence import Share
from lol_draft.core.stats import MIN_MEAN
from lol_draft.dao.build_reads.objectives import first_inhibitors
from lol_draft.schemas.objectives import FirstInhibitor, InhibitorLane

if TYPE_CHECKING:
    from sqlalchemy import Connection

LANES = ("top", "mid", "bot")


def _median(clocks: list[int]) -> float | None:
    return median(clocks) if len(clocks) >= MIN_MEAN else None


# `mine`: the team's rows, one per game; `league`: both sides of the games it did not play
def first_inhibitor(
    conn: Connection, window: str, mine: list[dict[str, Any]], league: list[dict[str, Any]]
) -> FirstInhibitor:
    falls = first_inhibitors(conn, window)
    ours = [(falls[r["game"]], r["team"]) for r in mine if r["game"] in falls]
    took = [(t, lane) for (t, lane, taker), team in ours if taker == team]
    lost = [(t, lane) for (t, lane, taker), team in ours if taker != team]

    def lanes(found: list[tuple[int, str]], lane: str) -> Share:
        return Share(count=sum(at == lane for _, at in found), total=len(found))

    return FirstInhibitor(
        took=Share(count=len(took), total=len(ours)),
        clock=_median([t for t, _ in took]),
        lost_clock=_median([t for t, _ in lost]),
        league_clock=_median([falls[g][0] for g in {r["game"] for r in league} if g in falls]),
        lanes=[InhibitorLane(lane=x, took=lanes(took, x), lost=lanes(lost, x)) for x in LANES],
    )
