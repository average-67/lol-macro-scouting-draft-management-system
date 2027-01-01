from dataclasses import dataclass
from typing import TYPE_CHECKING

from lol_draft.core.errors import NotFound
from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.draft.counters import LaneCounter, LaneCounters
from lol_draft.schemas.enums import ErrorCode, Role

if TYPE_CHECKING:
    from lol_draft.services.draft.lists.counters import Counters

EDGE_GOLD = 250
CHAMPION_K = 40
PAIR_K = 160


@dataclass(frozen=True, slots=True)
class Edge:
    champion: str
    edge: float
    games: int
    own_games: int
    met: int
    behind: int


def lane_edges(counts: Counters, role: str, champion: str) -> dict[str, Edge]:
    strong = counts.lane_strength(role)
    own_games, mine = strong.get(champion, (0, 0.0))
    met = counts.lane_meetings(role, champion)
    out = {}
    for other, (games, strength) in strong.items():
        if other == champion:
            continue
        n, behind, total = met.get(other, (0, 0, 0.0))
        base = strength - mine
        edge = base + (total - n * base) / (n + PAIR_K)
        out[other] = Edge(other, edge, games, own_games, n, behind)
    return out


def lane_answers(counts: Counters, role: str, champion: str) -> list[LaneCounter]:
    found = [e for e in lane_edges(counts, role, champion).values() if e.edge >= EDGE_GOLD]
    found.sort(key=lambda e: (-e.edge, e.champion))
    return [
        LaneCounter(
            champion=e.champion,
            edge_gold=round(e.edge),
            lane_games=e.games,
            own_games=e.own_games,
            met=Share(count=e.behind, total=e.met),
        )
        for e in found
    ]


def champion_lanes(counts: Counters, champion: str, role: str | None) -> LaneCounters:
    main_role = counts.main_role(champion)
    if main_role is None:
        raise NotFound(ErrorCode.champion_not_found, champion=champion)
    role = role or main_role
    return LaneCounters(
        champion=champion,
        role=Role(role),
        stronger=lane_answers(counts, role, champion),
    )
