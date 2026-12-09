# 17-D1 (C1): lane strength dominates matchup; shrink champions with 40 games at 0 and pairs
# with 160, covering pairs that never met. Fitted on 2025, the +250 rule led at 15 in 452/672
# (67%) of 2026 games, versus 409/655 (62%) for the old 5-meeting raw rule.

from dataclasses import dataclass
from typing import TYPE_CHECKING

from lol_draft.core.errors import NotFound
from lol_draft.core.evidence import Rate
from lol_draft.schemas.counters import LaneAnswer, LaneAnswers
from lol_draft.schemas.enums import ErrorCode, Role, Unit

if TYPE_CHECKING:
    from lol_draft.dao.counters import CounterDao

EDGE_GOLD = 250
CHAMPION_K = 40
PAIR_K = 160


@dataclass(frozen=True, slots=True)
class Edge:
    champion: str
    edge: float  # expected lane gold lead at 15:00 of `champion` over the asked one
    games: int  # `champion`'s games in the role
    own_games: int  # the asked champion's games in the role
    met: int  # meetings of the two
    behind: int  # meetings with the asked champion behind


def lane_edges(counts: CounterDao, role: str, champion: str) -> dict[str, Edge]:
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


def lane_answers(counts: CounterDao, role: str, champion: str) -> list[LaneAnswer]:
    found = [e for e in lane_edges(counts, role, champion).values() if e.edge >= EDGE_GOLD]
    found.sort(key=lambda e: (-e.edge, e.champion))
    return [
        LaneAnswer(
            champion=e.champion,
            edge_gold=round(e.edge),
            lane_games=e.games,
            own_games=e.own_games,
            met=Rate(x=e.behind, n=e.met, unit=Unit.meetings),
        )
        for e in found
    ]


def champion_lanes(counts: CounterDao, champion: str, role: str | None) -> LaneAnswers:
    main_role = counts.main_role(champion)
    if main_role is None:
        raise NotFound(ErrorCode.champion_not_found, champion=champion)
    role = role or main_role
    return LaneAnswers(
        champion=champion, role=Role(role), leaders=lane_answers(counts, role, champion)
    )
