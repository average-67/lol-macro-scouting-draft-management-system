from collections import Counter, deque
from typing import TYPE_CHECKING

from lol_draft.core.draft.counters import (
    PROTECT_LEAGUE_GAMES,
    PROTECT_MIN_PICKS,
    PROTECT_RECENT,
    PROTECT_TOP,
)
from lol_draft.core.numbers.evidence import THIN, Evidence, Share
from lol_draft.core.numbers.order import ranked
from lol_draft.core.windows import ALL
from lol_draft.evaluate.base.bootstrap import cluster_gain
from lol_draft.evaluate.base.notes import evidence_of
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.evaluate.base.walk import by_start
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.services.matches.rows import TeamGame, team_games

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

type Cells = dict[int, list[float]]


def protect_cells(rows: list[TeamGame]) -> dict[int, Cells]:
    history: dict[str, list[TeamGame]] = {}
    league: deque[list[TeamGame]] = deque(maxlen=PROTECT_LEAGUE_GAMES)
    out: dict[int, Cells] = {}
    for together in by_start(rows):
        bans = {(r.game, r.team): r.named("ban") for r in together}
        recent = Counter(c for g in league for r in g for c in r.named("ban"))
        sides_seen = sum(len(g) for g in league) or 1
        for r in together:
            past = history.get(r.team, [])
            if r.number != 1 or len(past) < THIN:
                continue
            counts = Counter(c for p in past[-PROTECT_RECENT:] for c in p.picks.values())
            top = [c for c, k in ranked(counts)[:PROTECT_TOP] if k >= PROTECT_MIN_PICKS]
            for c in top:
                cell = out.setdefault(r.season or 0, {}).setdefault(r.series, [0.0, 0, 0.0, 0])
                cell[0] += c in bans[r.game, r.opponent]
                cell[1] += 1
                cell[2] += recent[c] / sides_seen
                cell[3] += 1
        games: dict[int, list[TeamGame]] = {}
        for r in together:
            history.setdefault(r.team, []).append(r)
            games.setdefault(r.game, []).append(r)
        league.extend(games.values())
    return out


class Protect(NoteStudy):
    name = "protect"

    def note(self, store: Store) -> TestNote:
        rows = team_games(store, ALL)
        cells = protect_cells(rows)
        if not cells:
            return TestNote(key=CheckKey.protect, evidence=Evidence.untested)
        season = max(cells)
        clusters = [(c[0], int(c[1]), c[2], int(c[3])) for c in cells[season].values()]
        banned, lists = sum(c[0] for c in clusters), sum(c[1] for c in clusters)
        expected = sum(c[2] for c in clusters)
        span = cluster_gain(clusters)
        if span is None or not lists:
            return TestNote(key=CheckKey.protect, evidence=Evidence.untested, season=season)
        return TestNote(
            key=CheckKey.protect,
            evidence=evidence_of(span),
            statistic=TestStatistic.gain,
            value=round(banned / lists - expected / lists, 4),
            low=round(span[0], 4),
            high=round(span[1], 4),
            baseline=round(expected / lists, 4),
            hit=Share(count=int(banned), total=lists),
            league=Share(count=round(expected), total=lists),
            games=lists,
            clusters=len(clusters),
            season=season,
        )
