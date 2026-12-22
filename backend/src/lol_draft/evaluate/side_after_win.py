# Does a team's red-side rate in the games after a win repeat? Walk-forward over each team's
# consecutive events: the team's rate in such games in its previous event, shrunk toward the
# league's rate there (other teams, same event) with `k` pseudo-games, against the league's rate
# alone, scored by Brier on the same games of its next event. `k` is chosen on the seasons before
# the latest, the latest season scores it with whole series resampled.

import logging
from collections import defaultdict
from itertools import pairwise
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence
from lol_draft.core.stats import shrink_mean
from lol_draft.core.windows import ALL
from lol_draft.dao.build_reads.results import results
from lol_draft.evaluate.bootstrap import cluster_gain
from lol_draft.evaluate.notes import evidence_of
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.schemas.evaluation import TestNote
from lol_draft.services.rows import TeamGame, team_games

if TYPE_CHECKING:
    from datetime import datetime

    from sqlalchemy import Engine

log = logging.getLogger("lol_draft")

SIDE_K = 20  # pseudo-games of the league's rate; chosen on the seasons before the latest
MIN_SEASONS = 2  # one to choose k on, one to score it
GRID = (0, 2, 5, 10, 20, 50, 100)
type Cells = dict[str, list[float]]  # series -> [baseline loss, games, rule loss, games]


def team_events(rows: list[TeamGame]) -> dict[str, list[str]]:
    seen: dict[str, dict[str, None]] = defaultdict(dict)
    for r in rows:  # rows are in start order
        seen[r.team].setdefault(r.event)
    return {team: list(events) for team, events in seen.items()}


def after_win_cells(
    rows: list[TeamGame], starts: dict[str, datetime], season: int, k: float
) -> Cells:
    after = [r for r in rows if r.after_win]
    by = defaultdict(list)
    for r in after:
        by[r.team, r.event].append(r)
    league_of = defaultdict(list)
    for r in after:
        league_of[r.event].append(r)
    cells: Cells = defaultdict(lambda: [0.0, 0.0, 0.0, 0.0])
    for team, events in team_events(rows).items():
        for a, b in pairwise(events):
            nxt = by.get((team, b), [])
            if not nxt or nxt[0].season != season:
                continue
            cut = min(starts[r.game] for r in nxt)
            prev = [r for r in by.get((team, a), []) if starts[r.game] < cut]
            league = [r for r in league_of[a] if r.team != team and starts[r.game] < cut]
            if not prev or not league:
                continue
            base = sum(r.red for r in league) / len(league)
            own = shrink_mean(sum(r.red for r in prev) / len(prev), len(prev), base, k)
            for r in nxt:
                cell = cells[r.series]
                cell[0] += (base - r.red) ** 2
                cell[1] += 1
                cell[2] += (own - r.red) ** 2
                cell[3] += 1
    return cells


def _gain(cells: Cells) -> float:
    return sum(c[0] - c[2] for c in cells.values())


def after_win_red_test(build: Engine) -> TestNote:
    with build.connect() as conn:
        rows = team_games(conn, ALL)
        starts = {g["game"]: g["started_at"] for g in results(conn)}
    rows = [r for r in rows if r.game in starts]
    seasons = sorted({r.season for r in rows if r.season is not None})
    if len(seasons) < MIN_SEASONS:
        return TestNote(key=CheckKey.after_win_red, evidence=Evidence.untested)
    latest = seasons[-1]
    tuned = {k: sum(_gain(after_win_cells(rows, starts, s, k)) for s in seasons[:-1]) for k in GRID}
    if (best := max(tuned, key=tuned.__getitem__)) != SIDE_K:
        log.warning("side k chosen on %s is %s, served %s", seasons[:-1], best, SIDE_K)
    cells = after_win_cells(rows, starts, latest, SIDE_K)
    n = sum(c[1] for c in cells.values())
    span = cluster_gain([(c[0], int(c[1]), c[2], int(c[3])) for c in cells.values()])
    if not n or span is None:
        return TestNote(key=CheckKey.after_win_red, evidence=Evidence.untested)
    base, score = sum(c[0] for c in cells.values()) / n, sum(c[2] for c in cells.values()) / n
    return TestNote(
        key=CheckKey.after_win_red,
        evidence=evidence_of(span),
        statistic=TestStatistic.brier_gain,
        value=round(base - score, 5),
        low=round(span[0], 5),
        high=round(span[1], 5),
        baseline=round(base, 5),
        score=round(score, 5),
        games=n,
        clusters=len(cells),
        season=latest,
    )
