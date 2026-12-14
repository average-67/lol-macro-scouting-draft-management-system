from collections import Counter
from typing import TYPE_CHECKING

from lol_draft.core.order import ranked
from lol_draft.core.part import GAME_NUMBERS
from lol_draft.schemas.draft_habits import ChampionCount
from lol_draft.schemas.enums import Role
from lol_draft.schemas.sheet import GameSlot, RolePriority, SheetOut

if TYPE_CHECKING:
    from lol_draft.schemas.draft_habits import DraftHabitsOut
    from lol_draft.schemas.fearless import FearlessOut
    from lol_draft.schemas.matchup import MatchupOut
    from lol_draft.schemas.players import PlayersOut

PRIORITY = 5


def priority_by_role(habits: DraftHabitsOut) -> list[RolePriority]:
    by_role: dict[Role, Counter[str]] = {role: Counter() for role in Role}
    for c in habits.champions:
        if c.picked.x and c.roles:
            by_role[next(iter(c.roles))][c.champion] = c.picked.x
    picked = {c.champion: c.picked for c in habits.champions}
    return [
        RolePriority(
            role=role,
            champions=[
                ChampionCount(champion=name, rate=picked[name])
                for name, _ in ranked(counts, PRIORITY)
            ],
        )
        for role, counts in by_role.items()
    ]


def compose(
    players: PlayersOut, habits: DraftHabitsOut, fearless: FearlessOut, matchup: MatchupOut
) -> SheetOut:
    return SheetOut(
        players=players.players,
        priority_by_role=priority_by_role(habits),
        first_bans=habits.first_bans,
        first_picks=habits.first_picks,
        our_bans=matchup.our_bans,
        their_bans=matchup.their_bans,
        fearless_tracker=[
            GameSlot(
                game_number=k,
                champions=[
                    ChampionCount(champion=b.champion, rate=b.team[k - 1])
                    for b in fearless.champions
                ],
            )
            for k in GAME_NUMBERS
        ],
    )
