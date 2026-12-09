# 17-D1 (C1): a lane edge is mostly the champion's own lane strength, not the matchup. Each
# champion's mean lane gold at 15 is shrunk with 40 games at 0 and the pair's own extra with
# 160 (both fitted on 2025, scored on 2026). Flagging at +250 led at 15 in 452/672 (67%),
# against 409/655 (62%) for the old 5-meeting raw rule, and it covers pairs that never met.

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


# one other champion against the asked one in a role
@dataclass(frozen=True, slots=True)
class Edge:
    champion: str
    edge: float  # expected lane gold lead at 15:00 of `champion` over the asked one
    games: int  # `champion`'s games in the role
    own_games: int  # the asked champion's games in the role
    met: int  # meetings of the two
    behind: int  # meetings with the asked champion behind


# every champion of the role against `champion`: lane strengths apart, plus the pair's own extra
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


# the role asked, else the champion's main role; unknown champion: 404
def champion_lanes(counts: CounterDao, champion: str, role: str | None) -> LaneAnswers:
    role = role or counts.main_role(champion)
    if role is None:
        raise NotFound(ErrorCode.champion_not_found, champion=champion)
    return LaneAnswers(
        champion=champion, role=Role(role), leaders=lane_answers(counts, role, champion)
    )
