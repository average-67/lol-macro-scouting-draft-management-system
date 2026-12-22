# Does a team's share of the dragons repeat from its earlier events to its next one, beyond the
# result of the game? Event-forward: the team's mean share, with the share the games' result
# explains taken out, over every game before the event, pulled toward 0 with the objectives
# constant; each game of the event is scored by squared error against the league's result-only
# line. Scored on the latest season with whole series resampled; the constant is the app's.

from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence
from lol_draft.core.stats import shrink_mean
from lol_draft.core.windows import ALL
from lol_draft.dao.build_reads.units import detail_team_rows
from lol_draft.evaluate.bootstrap import cluster_bootstrap
from lol_draft.evaluate.notes import evidence_of
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.schemas.evaluation import TestNote
from lol_draft.services.objectives import K, measured

if TYPE_CHECKING:
    from sqlalchemy import Engine

MIN_HISTORY = 8  # earlier games of the team
MIN_LINE_GAMES = 100  # games the result-only line needs before it scores or teaches


def dragon_cells(rows: list[dict]) -> tuple[dict[int, dict[str, list[float]]], int]:
    rows = [r for r in rows if r["dragon_share"] is not None]  # in start order
    events: dict[str, list[dict]] = {}
    for r in rows:
        events.setdefault(r["event"], []).append(r)
    seen: dict[str, list[float]] = defaultdict(lambda: [0.0, 0])  # team -> residual sum, games
    result: dict[bool, list[float]] = {True: [0.0, 0], False: [0.0, 0]}  # win -> share sum, games
    out: dict[int, dict[str, list[float]]] = defaultdict(dict)
    teams = set()
    taken = 0
    for later in events.values():
        # only games that started before the event's first game teach the line and the history,
        # each read with the line as it stood before it, also when another event ran at the time
        cut = later[0]["started_at"]
        while taken < len(rows) and rows[taken]["started_at"] < cut:
            r = rows[taken]
            taken += 1
            if sum(n for _, n in result.values()) >= MIN_LINE_GAMES:
                s, n = result[bool(r["win"])]
                seen[r["team"]][0] += r["dragon_share"] - (s / n if n else 0.0)
                seen[r["team"]][1] += 1
            result[bool(r["win"])][0] += r["dragon_share"]
            result[bool(r["win"])][1] += 1
        known = sum(n for _, n in result.values()) >= MIN_LINE_GAMES
        line = {w: (s / n if n else 0.0) for w, (s, n) in result.items()}
        for r in later if known else []:
            residual = r["dragon_share"] - line[bool(r["win"])]
            history = seen[r["team"]]
            if history[1] >= MIN_HISTORY:
                teams.add(r["team"])
                predicted = shrink_mean(history[0] / history[1], int(history[1]), 0.0, K["dragon"])
                cell = out[r["season"] or 0].setdefault(r["series"], [0.0, 0])
                cell[0] += residual**2 - (residual - predicted) ** 2
                cell[1] += 1
    return out, len(teams)


def dragon_events_test(build: Engine) -> TestNote:
    with build.connect() as conn:
        rows = measured(detail_team_rows(conn, ALL))
    cells, teams = dragon_cells(rows)
    key = CheckKey.macro_dragon_share
    if not cells:
        return TestNote(key=key, evidence=Evidence.untested)
    season = max(cells)
    clusters = [(c[0], int(c[1])) for c in cells[season].values()]
    span = cluster_bootstrap(clusters)
    games = sum(n for _, n in clusters)
    if span is None or not games:
        return TestNote(key=key, evidence=Evidence.untested, season=season)
    return TestNote(
        key=key,
        evidence=evidence_of(span),
        statistic=TestStatistic.gain,
        value=round(sum(x for x, _ in clusters) / games, 6),
        low=round(span[0], 6),
        high=round(span[1], 6),
        games=games,
        clusters=len(clusters),
        teams=teams,
        season=season,
    )
