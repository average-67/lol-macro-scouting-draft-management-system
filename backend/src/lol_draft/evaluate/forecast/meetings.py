from collections import Counter, defaultdict, deque
from itertools import groupby
from operator import itemgetter
from typing import TYPE_CHECKING

from lol_draft.core.windows import ALL
from lol_draft.dao.reads.results import results
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.evaluate.base.tries import Tries
from lol_draft.evaluate.base.walk import by_start
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.matches.rows import TeamGame, team_games
from lol_draft.services.matchup.matchup import SeasonRecords

if TYPE_CHECKING:
    from lol_draft.dao.store import Store
    from lol_draft.schemas.checks.evaluation import TestNote

FORM = 5


def better_record(records: SeasonRecords, season: int, a: str, b: str) -> str | None:
    x, y = records.rate(season, a), records.rate(season, b)
    if not x.total or not y.total or x.count * y.total == y.count * x.total:
        return None
    return a if x.count * y.total > y.count * x.total else b


def score_meetings(rows: list[TeamGame]) -> Tries:
    met: Counter[tuple[str, str]] = Counter()
    records = SeasonRecords()
    tries = Tries()
    for together in by_start(rows):
        for r in together:
            ahead = met[r.team, r.opponent] - met[r.opponent, r.team]
            if (
                ahead > 0
                and r.season is not None
                and (best := better_record(records, r.season, r.team, r.opponent))
            ):
                tries.add(r.season, r.series, ours=r.won, guess=(best == r.team) == r.won)
        for r in together:
            if r.won:
                met[r.team, r.opponent] += 1
                if r.season is not None:
                    records.add(r.season, "", r.team, r.opponent, r.team)
    return tries


class Meetings(NoteStudy):
    name = "meetings"

    def note(self, store: Store) -> TestNote:
        return score_meetings(team_games(store, ALL)).note(CheckKey.head_to_head)


def score_form(games: list[dict]) -> Tries:
    last: dict[str, deque[bool]] = defaultdict(lambda: deque(maxlen=FORM))
    records = SeasonRecords()
    tries = Tries()
    for _, group in groupby(games, key=itemgetter("started_at")):
        together = list(group)
        for g in together:
            blue, red = last[g["blue"]], last[g["red"]]
            if (
                len(blue) == len(red) == FORM
                and sum(blue) != sum(red)
                and (best := better_record(records, g["season"], g["blue"], g["red"]))
            ):
                hot = g["blue"] if sum(blue) > sum(red) else g["red"]
                tries.add(
                    g["season"], g["series"], ours=hot == g["winner"], guess=best == g["winner"]
                )
        for g in together:
            for team in (g["blue"], g["red"]):
                last[team].append(team == g["winner"])
            records.add(g["season"], g["league"], g["blue"], g["red"], g["winner"])
    return tries


class LastGames(NoteStudy):
    name = "last_games"

    def note(self, store: Store) -> TestNote:
        return score_form(results(store)).note(CheckKey.last_games)
