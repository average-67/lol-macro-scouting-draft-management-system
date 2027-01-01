from typing import TYPE_CHECKING

from lol_draft.core.draft.counters import GOALS
from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.draft.ledger import PlanCard, PlanGoal, PressurePoint
from lol_draft.services.draft.board import forecast

if TYPE_CHECKING:
    from lol_draft.services.draft.lists.counters import Counters

PRESSURE_FROM = 3
PRESSURE_PLAYERS = 3


def _goals(counts: Counters, team: str) -> list[PlanGoal]:
    found = counts.goals(team)
    return [
        PlanGoal(first=first, rate=Share(count=found[first][0], total=found[first][1]))
        for first in GOALS
        if first in found
    ]


def pressure(open_: dict[str, tuple[int, int]]) -> PressurePoint | None:
    pools = {p: (left, total) for p, (left, total) in open_.items() if total}
    if len(pools) < PRESSURE_PLAYERS:
        return None
    fewest = min(left for left, _ in pools.values())
    alone = [p for p, (left, _) in pools.items() if left == fewest]
    if len(alone) != 1:
        return None
    left, total = pools[alone[0]]
    return PressurePoint(player=alone[0], open=Share(count=left, total=total))


def build_plan(
    counts: Counters,
    teams: list[str],
    games: range,
    gone: set[str],
    open_: dict[str, dict[str, tuple[int, int]]],
) -> dict[str, list[PlanCard]]:
    out = {}
    for team in teams:
        card = PlanCard(
            game_number=games[0],
            forecast=forecast(
                counts, team, next(t for t in teams if t != team), gone=frozenset(gone)
            ),
            goals=_goals(counts, team),
            pressure=None,
        )
        point = pressure(open_[team])
        out[team] = [
            card.model_copy(
                update={"game_number": n, "pressure": point if n >= PRESSURE_FROM else None}
            )
            for n in games
        ]
    return out
