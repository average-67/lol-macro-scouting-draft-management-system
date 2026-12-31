from typing import TYPE_CHECKING, Any

from lol_draft.core.numbers.evidence import Share
from lol_draft.core.numbers.samples import median_of
from lol_draft.dao.reads.objectives import first_inhibitors
from lol_draft.schemas.game.objectives import FirstInhibitor, InhibitorLane

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

LANES = ("top", "mid", "bot")


def first_inhibitor(
    store: Store, mine: list[dict[str, Any]], league: list[dict[str, Any]]
) -> FirstInhibitor:
    falls = first_inhibitors(store)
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
