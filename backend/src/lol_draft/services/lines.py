from typing import TYPE_CHECKING

from lol_draft.schemas.lines import Line, LinesOut
from lol_draft.services.draft.next_game import INSTEAD, open_picks
from lol_draft.services.draft.pool_mark import pool_owner

if TYPE_CHECKING:
    from lol_draft.dao.counters import CounterDao
    from lol_draft.schemas.common import Suggestion
    from lol_draft.schemas.matchup import MatchupOut


# the player of `team` whose pool holds the champion, and what he picks with it gone
def _line(counts: CounterDao, team: str, s: Suggestion) -> Line:
    owner = pool_owner(counts, team, s.subject)
    instead = open_picks(counts, owner[1], owner[0], {s.subject}, INSTEAD) if owner else []
    return Line(
        champion=s.subject,
        rate=s.rate,
        elsewhere=s.elsewhere,
        in_pool_of=owner[1] if owner else None,
        instead=instead,
    )


# the two ban lists of /matchup, each champion with the player it hits and his replacements
def build_lines(counts: CounterDao, pair: MatchupOut, team: str, opponent: str) -> LinesOut:
    return LinesOut(
        window=pair.window,
        games=pair.games,
        protect=[_line(counts, team, s) for s in pair.opponent_bans],
        target=[_line(counts, opponent, s) for s in pair.team_bans],
    )
