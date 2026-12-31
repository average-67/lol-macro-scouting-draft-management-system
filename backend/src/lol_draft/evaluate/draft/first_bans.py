from collections import Counter, defaultdict, deque
from typing import TYPE_CHECKING

from lol_draft.core.draft.pools import DRAFT_LEAGUE_GAMES, TEAM_GAMES
from lol_draft.core.numbers.evidence import THIN
from lol_draft.core.numbers.order import ranked
from lol_draft.core.windows import ALL
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.evaluate.base.tries import Tries
from lol_draft.evaluate.base.walk import by_start
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.matches.rows import TeamGame, team_games

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.dao.store import Store
    from lol_draft.schemas.checks.evaluation import TestNote

FIRST = ("ban", 1)
SHOWN = 3


def _most(games: Iterable[TeamGame]) -> set[str]:
    counts = Counter(c for r in games for c in r.own.get(FIRST, ()))
    return {c for c, _ in ranked(counts, SHOWN)}


def score_first_bans(rows: list[TeamGame]) -> Tries:
    history: dict[str, deque[TeamGame]] = defaultdict(lambda: deque(maxlen=TEAM_GAMES))
    league: deque[TeamGame] = deque(maxlen=2 * DRAFT_LEAGUE_GAMES)
    tries = Tries()
    for together in by_start(rows):
        usual = _most(league)
        for r in together:
            if len(history[r.team]) < THIN:
                continue
            named = _most(history[r.team])
            for c in r.own.get(FIRST, ()):
                tries.add(r.season, r.series, ours=c in named, guess=c in usual)
        for r in together:
            history[r.team].append(r)
            league.append(r)
    return tries


class FirstBans(NoteStudy):
    name = "first_bans"

    def note(self, store: Store) -> TestNote:
        tries = score_first_bans(team_games(store, ALL))
        if tries.cells:
            tries.cells = {max(tries.cells): tries.cells[max(tries.cells)]}
        return tries.note(CheckKey.champion_habits)
