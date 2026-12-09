# The draft sheet: put together at request time from the stored players, draft habits, Fearless
# and matchup answers of one team and window; nothing is counted here
from typing import TYPE_CHECKING

from lol_draft.schemas.draft_habits import ChampionCount
from lol_draft.schemas.enums import Role
from lol_draft.schemas.sheet import GameSlot, SheetOut
from lol_draft.services.rows import GAME_NUMBERS

if TYPE_CHECKING:
    from lol_draft.schemas.draft_habits import DraftHabitsOut
    from lol_draft.schemas.fearless import FearlessOut
    from lol_draft.schemas.matchup import MatchupOut
    from lol_draft.schemas.players import PlayersOut

PRIORITY = 5


# each picked champion under the role it was played in most, most picked first
def priority_by_role(habits: DraftHabitsOut) -> dict[Role, list[ChampionCount]]:
    out: dict[Role, list[ChampionCount]] = {role: [] for role in Role}
    picked = sorted(
        (c for c in habits.champions if c.picked.x and c.roles),
        key=lambda c: (-c.picked.x, c.champion),
    )
    for c in picked:
        role = next(iter(c.roles))
        if len(out[role]) < PRIORITY:
            out[role].append(ChampionCount(champion=c.champion, rate=c.picked))
    return out


def compose(
    players: PlayersOut, habits: DraftHabitsOut, fearless: FearlessOut, matchup: MatchupOut
) -> SheetOut:
    return SheetOut(
        players=players.players,
        priority_by_role=priority_by_role(habits),
        first_bans=habits.first_bans,
        first_picks=habits.first_picks,
        bans_on_us=matchup.preview.our_bans,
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
