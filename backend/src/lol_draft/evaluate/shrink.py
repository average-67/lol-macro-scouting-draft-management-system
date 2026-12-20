# Does pulling a champion's pick share toward the league's forecast the team's later picks better
# than its raw share? Walk-forward inside each season: before each game of a team with MIN_GAMES
# earlier games, every champion the team picked before (and the league's 30 most picked) is
# forecast by the raw share and by the share shrunk with `k` pseudo-games of the league's share;
# the outcome is whether the team picked it. `k` is chosen on the seasons before the latest, the
# latest season scores it with whole series resampled.

import logging
from collections import Counter, defaultdict
from itertools import groupby
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence
from lol_draft.core.rules import SHRINK_K
from lol_draft.core.stats import cluster_gain, shrink_mean
from lol_draft.core.windows import ALL
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.schemas.evaluation import TestNote
from lol_draft.services.rows import TeamGame, team_games

if TYPE_CHECKING:
    from sqlalchemy import Engine

log = logging.getLogger("lol_draft")

MIN_GAMES = 8
MIN_SEASONS = 2  # one to choose k on, one to score it
LEAGUE_TOP = 30
GRID = (0, 5, 10, 20, 40, 80, 160, 320)
# series -> per grid entry [Brier sum, forecasts]
type Cells = dict[str, list[list[float]]]


def _picked(r: TeamGame) -> set[str]:
    return {c for (kind, _), cs in r.own.items() if kind == "pick" for c in cs}


def _season(rows: list[TeamGame], ks: tuple[float, ...]) -> Cells:
    team_n: Counter[str] = Counter()
    team_c: dict[str, Counter[str]] = defaultdict(Counter)
    league_n = 0
    league_c: Counter[str] = Counter()
    cells: Cells = defaultdict(lambda: [[0.0, 0.0] for _ in ks])
    for _, grouped_rows in groupby(rows, key=lambda row: row.game):
        game_rows = list(grouped_rows)
        for r in game_rows:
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
        for r in game_rows:
            team_n[r.team] += 1
            league_n = sum(team_n.values())
            for c in _picked(r):
                team_c[r.team][c] += 1
                league_c[c] += 1
    return cells


def _mean(cells: Cells, i: int) -> float:
    count = sum(v[i][1] for v in cells.values())
    return sum(v[i][0] for v in cells.values()) / count if count else float("inf")


def shrink_test(build: Engine) -> TestNote:
    with build.connect() as conn:
        rows = team_games(conn, ALL)
    seasons = sorted({r.season for r in rows if r.season is not None})
    if len(seasons) < MIN_SEASONS:
        return TestNote(key=CheckKey.champion_shrink, evidence=Evidence.untested)
    ks = tuple(sorted({*GRID, SHRINK_K}))
    by_season = {s: _season([r for r in rows if r.season == s], ks) for s in seasons}
    latest = seasons[-1]
    # the choice is made on the seasons before the latest, with the same grid
    earlier = {f"{s}:{k}": v for s in seasons[:-1] for k, v in by_season[s].items()}
    k = ks[min(range(len(ks)), key=lambda idx: _mean(earlier, idx))]
    if k != SHRINK_K:
        log.warning("shrink k chosen on %s is %s, served %s", seasons[:-1], k, SHRINK_K)
    cells, i, raw = by_season[latest], ks.index(SHRINK_K), 0
    clusters = [(v[raw][0], int(v[raw][1]), v[i][0], int(v[i][1])) for v in cells.values()]
    span = cluster_gain(clusters)
    base, score = _mean(cells, raw), _mean(cells, i)
    evidence = Evidence.untested if span is None else Evidence.history
    if span is not None and span[0] > 0:
        evidence = Evidence.estimated
    return TestNote(
        key=CheckKey.champion_shrink,
        evidence=evidence,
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
