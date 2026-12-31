from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.draft.pools import TEAM_GAMES
from lol_draft.core.numbers.order import ranked
from lol_draft.core.windows import ALL
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.evaluate.base.tries import Tries
from lol_draft.evaluate.base.walk import by_start
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.champions.pools import bans_of
from lol_draft.services.matches.rows import TeamGame, team_games

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.dao.store import Store
    from lol_draft.schemas.checks.evaluation import TestNote

MEETINGS = 2
NAMED = 5


def _most(games: Iterable[TeamGame], locked: frozenset[str], n: int) -> list[str]:
    counts = Counter(c for r in games for c in bans_of(r) - locked)
    return [c for c, _ in ranked(counts, n)]


def aimed_tries(rows: list[TeamGame]) -> Tries:
    history: dict[str, list[TeamGame]] = defaultdict(list)
    tries = Tries()
    for together in by_start(rows):
        for r in together:
            past = history[r.team]
            met = [x for x in past if (x.opponent, x.season) == (r.opponent, r.season)]
            if len(met) < MEETINGS:
                continue
            named = _most(met, r.locked, NAMED)
            usual = _most(past[-TEAM_GAMES:], r.locked, len(named))
            for ours, guess in zip(named, usual, strict=False):
                made = bans_of(r)
                tries.add(r.season, r.series, ours=ours in made, guess=guess in made)
        for r in together:
            history[r.team].append(r)
    return tries


class Aimed(NoteStudy):
    name = "team_bans"

    def note(self, store: Store) -> TestNote:
        return aimed_tries(team_games(store, ALL)).note(CheckKey.team_bans)
