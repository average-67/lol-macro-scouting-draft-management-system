from typing import TYPE_CHECKING

from lol_draft.schemas.lines import Line, LinesOut
from lol_draft.services.draft.lists.pool_mark import pool_owner
from lol_draft.services.draft.next_game import INSTEAD, open_picks

if TYPE_CHECKING:
    from lol_draft.schemas.common import Suggestion
    from lol_draft.schemas.matchup.matchup import MatchupOut
    from lol_draft.services.draft.lists.counters import Counters


def _line(counts: Counters, team: str, s: Suggestion, gone: frozenset[str]) -> Line:
    owner = pool_owner(counts, team, s.subject)
    out = {s.subject, *gone}
    instead = open_picks(counts, owner[1], owner[0], out, INSTEAD) if owner else []
    return Line(
        champion=s.subject,
        rate=s.rate,
        elsewhere=s.elsewhere,
        in_pool_of=owner[1] if owner else None,
        instead=instead,
    )


def build_lines(
    counts: Counters,
    pair: MatchupOut,
    team: str,
    opponent: str,
    gone: frozenset[str] = frozenset(),
) -> LinesOut:
    return LinesOut(
        window=pair.window,
        games=pair.games,
        protect=[_line(counts, team, s, gone) for s in pair.opponent_bans],
        target=[_line(counts, opponent, s, gone) for s in pair.team_bans],
    )
