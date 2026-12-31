from collections import Counter, defaultdict, deque
from typing import TYPE_CHECKING

from lol_draft.core.rules import AFTER_LOSS_LAST, AFTER_LOSS_MIN
from lol_draft.core.windows import ALL
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.evaluate.base.tries import Tries
from lol_draft.evaluate.base.walk import by_start
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.matches.rows import TeamGame, team_games
from lol_draft.services.matchup.matchup import SeasonRecords

if TYPE_CHECKING:
    from lol_draft.dao.store import Store
    from lol_draft.schemas.checks.evaluation import TestNote

LEAGUE_LAST = 200


def score_after_loss(rows: list[TeamGame]) -> Tries:
    history: dict[str, deque[bool]] = defaultdict(lambda: deque(maxlen=AFTER_LOSS_LAST))
    league: deque[bool] = deque(maxlen=LEAGUE_LAST)
    tries = Tries()
    for together in by_start(rows):
        lost = [r for r in together if r.after_loss]
        for r in lost:
            mine = history[r.team]
            if len(mine) >= AFTER_LOSS_MIN and league:
                usual = sum(league) * 2 > len(league)
                own = usual if sum(mine) * 2 == len(mine) else sum(mine) * 2 > len(mine)
                tries.add(r.season, r.series, ours=r.first_pick == own, guess=r.first_pick == usual)
        for r in lost:
            history[r.team].append(r.first_pick)
            league.append(r.first_pick)
    return tries


class AfterLossFirstPick(NoteStudy):
    name = "after_loss_first_pick"

    def note(self, store: Store) -> TestNote:
        return score_after_loss(team_games(store, ALL)).note(CheckKey.after_loss_first_pick)


def score_sides(rows: list[TeamGame]) -> Tries:
    sides: dict[str, Counter[bool]] = defaultdict(Counter)
    records = SeasonRecords()
    tries = Tries()
    for together in by_start(rows):
        for r in together:
            mine = sides[r.team]
            if r.number != 1 or mine[True] == mine[False] or r.season is None:
                continue
            a, b = records.rate(r.season, r.team), records.rate(r.season, r.opponent)
            if a.total and b.total and a.count * b.total != b.count * a.total:
                worse = a.count * b.total < b.count * a.total
                usual = mine[True] > mine[False]
                tries.add(r.season, r.series, ours=r.red == usual, guess=r.red == worse)
        for r in together:
            if r.number == 1:
                sides[r.team][r.red] += 1
            if r.season is not None and r.won:
                records.add(r.season, "", r.team, r.opponent, r.team)
    return tries


class SideByGame(NoteStudy):
    name = "side_by_game"

    def note(self, store: Store) -> TestNote:
        return score_sides(team_games(store, ALL)).note(CheckKey.side_by_game)
