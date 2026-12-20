from typing import TYPE_CHECKING

from lol_draft.core.counters import GOALS
from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import Share
from lol_draft.schemas.enums import Role
from lol_draft.schemas.ledger import PlanCard, PlanGoal, PressurePoint, StressRow
from lol_draft.services.draft.board import forecast
from lol_draft.services.draft.next_game import INSTEAD, open_picks

if TYPE_CHECKING:
    from lol_draft.dao.counters import CounterDao

PRESSURE_FROM = 3  # the game of the series the pressure point is named from
PRESSURE_PLAYERS = 3  # players with a comfort pool it needs


def _goals(counts: CounterDao, team: str) -> list[PlanGoal]:
    found = counts.goals(team)
    return [
        PlanGoal(first=first, rate=Share(count=found[first][0], total=found[first][1]))
        for first in GOALS
        if first in found
    ]


# the fewest open comfort picks, if one player has them alone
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


def stress(counts: CounterDao, team: str, gone: set[str]) -> list[StressRow]:
    lineup = counts.lineup(team)
    out = []
    for role in ROLES:
        if role not in lineup:
            continue
        top = open_picks(counts, lineup[role], role, gone, 1)
        if not top:
            continue
        out.append(
            StressRow(
                player=lineup[role],
                role=Role(role),
                top=top[0],
                cover=open_picks(counts, lineup[role], role, gone | {top[0]}, INSTEAD),
            )
        )
    return out


# `open_`: team -> player -> (open comfort picks, comfort picks); `gone`: locked or picked now;
# one card per game number in `games`
def build_plan(
    counts: CounterDao,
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
            stress=stress(counts, team, gone),
        )
        point = pressure(open_[team])
        out[team] = [
            card.model_copy(
                update={"game_number": n, "pressure": point if n >= PRESSURE_FROM else None}
            )
            for n in games
        ]
    return out
