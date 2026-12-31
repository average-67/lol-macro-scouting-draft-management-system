from typing import TYPE_CHECKING

from lol_draft.schemas.matchup.sheet import SheetOut

if TYPE_CHECKING:
    from lol_draft.schemas.champions.draft_habits import HabitsOut
    from lol_draft.schemas.matchup.flags import FlagsOut
    from lol_draft.schemas.matchup.matchup import MatchupOut
    from lol_draft.schemas.players import PlayersOut


def compose(
    players: PlayersOut, habits: HabitsOut, matchup: MatchupOut, flags: FlagsOut
) -> SheetOut:
    return SheetOut(
        players=players.players,
        first_bans=habits.first_bans,
        first_picks=habits.first_picks,
        team_bans=matchup.team_bans,
        opponent_bans=matchup.opponent_bans,
        flags=flags.flags,
    )
