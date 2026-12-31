from collections import defaultdict, deque
from statistics import fmean
from typing import TYPE_CHECKING

from lol_draft.core.windows import ALL
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.evaluate.habits.walk import LEAST_CELL, by_time, scored, sign
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.champions.pools import proven_bans
from lol_draft.services.matches.rows import team_games

if TYPE_CHECKING:
    from collections.abc import Hashable, Iterable, Iterator

    from lol_draft.dao.store import Store
    from lol_draft.evaluate.habits.walk import Row, Try
    from lol_draft.schemas.checks.evaluation import TestNote

OWN_GAMES = 30
FACED_GAMES = 15
LEAST_GAMES = 5


def proven_tries(rows: Iterable[Row]) -> Iterator[Try]:
    events: dict[Hashable, list[float]] = defaultdict(lambda: [0.0, 0])
    own: dict[str, deque[float]] = defaultdict(lambda: deque(maxlen=OWN_GAMES))
    faced: dict[str, deque[float]] = defaultdict(lambda: deque(maxlen=FACED_GAMES))
    said = seen = 0
    for together in by_time(rows):
        for r in together:
            mine, theirs = own[r["team"]], faced[r["opponent"]]
            if len(mine) >= LEAST_GAMES and len(theirs) >= LEAST_GAMES:
                call, side = sign(fmean(mine)), sign(r["share"] - fmean(theirs))
                if call and side:
                    if seen >= LEAST_CELL:
                        usual = (said >= 0) == (side > 0)
                        yield r["series"], call == side, usual, usual
                    said += side
                    seen += 1
        new = []
        for r in together:
            total, games = events[r["event"], r["side"]]
            new.append((r, r["share"] - total / games if games >= LEAST_CELL else None))
        for r, over in new:
            cell = events[r["event"], r["side"]]
            cell[0] += r["share"]
            cell[1] += 1
            faced[r["opponent"]].append(r["share"])
            if over is not None:
                own[r["team"]].append(over)


class Proven(NoteStudy):
    name = "proven_bans"

    def note(self, store: Store) -> TestNote:
        found = proven_bans(store)
        rows = [
            {
                "game": r.game,
                "series": r.series,
                "started_at": r.at,
                "team": r.team,
                "opponent": r.opponent,
                "event": r.event,
                "side": r.red,
                "share": x / n,
            }
            for r in team_games(store, ALL)
            for x, n in [found.get((r.game, r.team), (0, 0))]
            if n
        ]
        return scored(CheckKey.proven_bans, proven_tries(rows), strength=False)[0]
