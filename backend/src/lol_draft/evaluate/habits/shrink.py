import logging
from collections import Counter, defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.core.numbers.evidence import Evidence
from lol_draft.core.numbers.stats import shrink_mean
from lol_draft.core.rules import SHRINK_K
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

log = logging.getLogger("lol_draft")

MIN_GAMES = 8
MIN_SEASONS = 2
LEAGUE_TOP = 30
GRID = (0, 5, 10, 20, 40, 80, 160, 320)
type Cells = dict[Any, list[list[float]]]


def _picked(r: TeamGame) -> set[str]:
    return {c for (kind, _), cs in r.own.items() if kind == "pick" for c in cs}


def _season(rows: list[TeamGame], ks: tuple[float, ...]) -> Cells:
    team_n: Counter[str] = Counter()
    team_c: dict[str, Counter[str]] = defaultdict(Counter)
    league_n = 0
    league_c: Counter[str] = Counter()
    cells: Cells = defaultdict(lambda: [[0.0, 0.0] for _ in ks])
    for together in by_start(rows):
        for r in together:
            n, others = team_n[r.team], league_n - team_n[r.team]
            if n >= MIN_GAMES and others > 0:
                mine = team_c[r.team]
                seen = {c for c, x in mine.items() if x > 0} | {
                    c for c, _ in league_c.most_common(LEAGUE_TOP)
                }
                picked = _picked(r)
                for c in seen:
                    base = (league_c[c] - mine[c]) / others
                    y = c in picked
                    for i, k in enumerate(ks):
                        p = shrink_mean(mine[c] / n, n, base, k)
                        cells[r.series][i][0] += (p - y) ** 2
                        cells[r.series][i][1] += 1
        for r in together:
            team_n[r.team] += 1
            league_n = sum(team_n.values())
            for c in _picked(r):
                team_c[r.team][c] += 1
                league_c[c] += 1
    return cells


def _mean(cells: Cells, i: int) -> float:
    count = sum(v[i][1] for v in cells.values())
    return sum(v[i][0] for v in cells.values()) / count if count else float("inf")


class Shrink(NoteStudy):
    name = "shrink"
    hackathon_only = True

    def note(self, store: Store) -> TestNote:
        rows = team_games(store, ALL)
        seasons = sorted({r.season for r in rows if r.season is not None})
        if len(seasons) < MIN_SEASONS:
            return TestNote(key=CheckKey.champion_shrink, evidence=Evidence.untested)
        ks = tuple(sorted({*GRID, SHRINK_K}))
        by_season = {s: _season([r for r in rows if r.season == s], ks) for s in seasons}
        latest = seasons[-1]
        earlier = {f"{s}:{k}": v for s in seasons[:-1] for k, v in by_season[s].items()}
        k = ks[min(range(len(ks)), key=lambda idx: _mean(earlier, idx))]
        if k != SHRINK_K:
            log.warning("shrink k chosen on %s is %s, served %s", seasons[:-1], k, SHRINK_K)
        cells, i, raw = by_season[latest], ks.index(SHRINK_K), 0
        clusters = [(v[raw][0], int(v[raw][1]), v[i][0], int(v[i][1])) for v in cells.values()]
        span = cluster_gain(clusters)
        base, score = _mean(cells, raw), _mean(cells, i)
        return TestNote(
            key=CheckKey.champion_shrink,
            evidence=evidence_of(span, Evidence.estimated),
            statistic=TestStatistic.brier_gain,
            value=round(base - score, 5),
            low=None if span is None else round(span[0], 5),
            high=None if span is None else round(span[1], 5),
            baseline=round(base, 5),
            score=round(score, 5),
            games=sum(int(v[i][1]) for v in cells.values()),
            clusters=len(cells),
            season=latest,
        )
