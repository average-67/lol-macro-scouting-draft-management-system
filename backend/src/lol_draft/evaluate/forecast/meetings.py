from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.windows import ALL
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.evaluate.base.tries import Tries
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.matches.rows import TeamGame, team_games

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.dao.store import Store
    from lol_draft.schemas.checks.evaluation import TestNote


def _by_series(rows: list[TeamGame]) -> Iterable[list[TeamGame]]:
    out: dict[int, list[TeamGame]] = defaultdict(list)
    for r in rows:
        out[r.series].append(r)
    return out.values()


def score_meetings(rows: list[TeamGame]) -> Tries:
    met: Counter[tuple[str, str]] = Counter()
    won: Counter[str] = Counter()
    played: Counter[str] = Counter()
    tries = Tries()
    for games in _by_series(rows):
        for r in games:
            ahead = met[r.team, r.opponent] - met[r.opponent, r.team]
            if ahead > 0 and played[r.team] and played[r.opponent]:
                better = won[r.team] / played[r.team] >= won[r.opponent] / played[r.opponent]
                tries.add(r.season, r.series, ours=r.won, guess=r.won == better)
        for r in games:
            met[r.team, r.opponent] += r.won
            won[r.team] += r.won
            played[r.team] += 1
    return tries


class Meetings(NoteStudy):
    name = "meetings"

    def note(self, store: Store) -> TestNote:
        return score_meetings(team_games(store, ALL)).note(CheckKey.head_to_head)
