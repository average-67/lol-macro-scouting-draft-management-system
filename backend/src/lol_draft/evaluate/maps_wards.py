# Does a team's ward map repeat? Per team and event the share of its ward spots over (cell, side)
# on the served 10x10 grid, minus the share of the other teams of the same event. The test is the
# Pearson r of that departure between a team's consecutive events, averaged over the team's
# transitions into the latest season, with whole teams resampled; r = 0 is no repeat.

import math
from collections import Counter, defaultdict
from itertools import pairwise
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence
from lol_draft.core.windows import ALL
from lol_draft.dao.build_reads.positions import game_spot_counts
from lol_draft.evaluate.bootstrap import cluster_bootstrap
from lol_draft.evaluate.notes import evidence_of
from lol_draft.evaluate.side_after_win import team_events
from lol_draft.schemas.enums import CheckKey, MapKind, TestStatistic
from lol_draft.schemas.evaluation import TestNote
from lol_draft.services.rows import TeamGame, team_games

if TYPE_CHECKING:
    from datetime import datetime

    from sqlalchemy import Engine

type Spots = Counter[tuple[int, int]]
MIN_CELLS = 3  # fewer cells than this has no correlation


def _share(counts: Spots) -> dict[tuple[int, int], float]:
    n = sum(counts.values())
    return {k: v / n for k, v in counts.items()} if n else {}


def pearson(a: dict, b: dict) -> float | None:
    keys = set(a) | set(b)
    if len(keys) < MIN_CELLS:
        return None
    xs, ys = [a.get(k, 0.0) for k in keys], [b.get(k, 0.0) for k in keys]
    mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys, strict=True))
    sx = math.sqrt(sum((x - mx) ** 2 for x in xs))
    sy = math.sqrt(sum((y - my) ** 2 for y in ys))
    return sxy / (sx * sy) if sx and sy else None


def departure(by_team: dict[str, Spots], team: str) -> dict[tuple[int, int], float]:
    league = Counter[tuple[int, int]]()
    for other, counts in by_team.items():
        if other != team:
            league += counts
    mine, rest = _share(by_team[team]), _share(league)
    return {k: mine.get(k, 0.0) - rest.get(k, 0.0) for k in set(mine) | set(rest)}


class Wards:
    def __init__(self, rows: list[TeamGame], spots: dict[tuple[str, str], Spots]) -> None:
        self.spots = spots
        self.games: dict[str, list[TeamGame]] = defaultdict(list)
        self.first: dict[tuple[str, str], datetime | None] = {}
        for r in rows:
            self.first.setdefault((r.team, r.event), r.at)
            if (r.game, r.team) in spots:
                self.games[r.event].append(r)

    # each team's spots in the event; with `until`, in its games before that start
    def placed(self, event: str, until: datetime | None = None) -> dict[str, Spots]:
        out: dict[str, Spots] = defaultdict(Counter)
        for r in self.games[event]:
            if until is None or (r.at is not None and r.at < until):
                out[r.team] += self.spots[r.game, r.team]
        return out

    # events overlap: the earlier map counts the games before the team's later event began
    def repeat(self, team: str, earlier: str, later: str) -> float | None:
        before = self.placed(earlier, self.first[team, later])
        after = self.placed(later)
        if team not in before or team not in after:
            return None
        return pearson(departure(before, team), departure(after, team))


def maps_wards_test(build: Engine) -> TestNote:
    with build.connect() as conn:
        rows = team_games(conn, ALL)
        wards = Wards(rows, game_spot_counts(conn, MapKind.wards))
    season_of = {r.event: r.season for r in rows}
    latest = max((s for s in season_of.values() if s is not None), default=None)
    by_team: dict[str, list[float]] = defaultdict(list)
    for team, events in team_events(rows).items():
        for a, b in pairwise(events):
            if season_of[b] == latest and (r := wards.repeat(team, a, b)) is not None:
                by_team[team].append(r)
    span = cluster_bootstrap([(sum(v), len(v)) for v in by_team.values()])
    transitions = sum(len(v) for v in by_team.values())
    if span is None or not transitions:
        return TestNote(key=CheckKey.maps_wards, evidence=Evidence.untested)
    return TestNote(
        key=CheckKey.maps_wards,
        evidence=evidence_of(span, Evidence.estimated),
        statistic=TestStatistic.correlation,
        value=round(sum(sum(v) for v in by_team.values()) / transitions, 4),
        low=round(span[0], 4),
        high=round(span[1], 4),
        pairs=transitions,
        teams=len(by_team),
        season=latest,
    )
