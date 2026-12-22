# Do opponents ban a team's most played picks more than the league does? Walk-forward over every
# game 1 of a series: the team's top three picks of its last 30 games (3 picks or more, 8+ games
# of history) against the same champion's ban rate over the league's last 150 games. Scored on
# the latest season with whole series resampled; nothing is tuned (the counts are the rule's).
# It failed on the 6 main leagues (-13.1 points), so the list is served as a record: history.

from collections import Counter, deque
from typing import TYPE_CHECKING

from lol_draft.core.counters import (
    PROTECT_LEAGUE_GAMES,
    PROTECT_MIN_PICKS,
    PROTECT_RECENT,
    PROTECT_TOP,
)
from lol_draft.core.evidence import THIN, Evidence, Share
from lol_draft.core.order import ranked
from lol_draft.core.windows import ALL
from lol_draft.evaluate.bootstrap import cluster_gain
from lol_draft.evaluate.walk import by_start
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.schemas.evaluation import TestNote
from lol_draft.services.rows import TeamGame, team_games

if TYPE_CHECKING:
    from sqlalchemy import Engine

type Cells = dict[str, list[float]]  # series -> [banned, lists, league rate summed, lists]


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
        games: dict[str, list[TeamGame]] = {}
        for r in together:
            history.setdefault(r.team, []).append(r)
            games.setdefault(r.game, []).append(r)
        league.extend(games.values())
    return out


def protect_test(build: Engine) -> TestNote:
    with build.connect() as conn:
        rows = team_games(conn, ALL)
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
        evidence=Evidence.history,
        statistic=TestStatistic.gain,
        value=round(banned / lists - expected / lists, 4),
        low=round(span[0], 4),
        high=round(span[1], 4),
        baseline=round(expected / lists, 4),
        hit=Share(count=int(banned), total=lists),
        games=lists,
        clusters=len(clusters),
        season=season,
    )
