from typing import TYPE_CHECKING, Any

from lol_draft.core.evidence import Share
from lol_draft.core.samples import median_of
from lol_draft.dao.build_reads.objectives import first_inhibitors
from lol_draft.schemas.objectives import FirstInhibitor, InhibitorLane

if TYPE_CHECKING:
    from sqlalchemy import Connection

LANES = ("top", "mid", "bot")


# `mine`: the team's rows, one per game; `league`: both sides of the games it did not play
def first_inhibitor(
    conn: Connection, window: str, mine: list[dict[str, Any]], league: list[dict[str, Any]]
) -> FirstInhibitor:
    falls = first_inhibitors(conn, window)
    ours = [(falls[r["game"]], r["team"]) for r in mine if r["game"] in falls]
    took = [(t, lane) for (t, lane, taker), team in ours if taker == team]
    lost = [(t, lane) for (t, lane, taker), team in ours if taker not in (team, None)]

    def lanes(found: list[tuple[int, str | None]], lane: str) -> Share:
        return Share(count=sum(at == lane for _, at in found), total=len(found))

    return FirstInhibitor(
        took=Share(count=len(took), total=len(ours)),
        lost=Share(count=len(lost), total=len(ours)),
        clock_s=median_of([t for t, _ in took]),
        lost_clock_s=median_of([t for t, _ in lost]),
        league_clock_s=median_of([falls[g][0] for g in {r["game"] for r in league} if g in falls]),
        lanes=[InhibitorLane(lane=x, took=lanes(took, x), lost=lanes(lost, x)) for x in LANES],
    )
