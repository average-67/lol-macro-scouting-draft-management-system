# Each lane whose flag the app would raise (one champion 250+ gold ahead of the other at 15:00 by
# `lane_edges`, from the games before this one): did the flagged champion lead at 15:00?

from bisect import bisect_left
from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import Share
from lol_draft.dao.counters import CounterDao
from lol_draft.evaluate.bootstrap import cluster_bootstrap
from lol_draft.evaluate.notes import evidence_of
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.schemas.evaluation import TestNote
from lol_draft.services.draft.counter_rows import LaneBook
from lol_draft.services.draft.lanes import EDGE_GOLD, lane_edges

if TYPE_CHECKING:
    from datetime import datetime

    from lol_draft.evaluate.played import Played


class LaneHits:
    def __init__(self) -> None:
        # season -> series -> led, flagged
        self.cells: dict[int, dict[str, list[int]]] = defaultdict(
            lambda: defaultdict(lambda: [0, 0])
        )

    def add(self, season: int, series: str, *, led: bool) -> None:
        cell = self.cells[season][series]
        cell[0] += led
        cell[1] += 1

    # the flagged champion led its lane at 15:00 (a coin: 0.5), by season; the latest season's
    # series-cluster interval gives the evidence
    def notes(self) -> list[TestNote]:
        if not self.cells:
            return []
        season = max(self.cells)
        cells = self.cells[season]
        led = Share(
            count=sum(c[0] for c in cells.values()), total=sum(c[1] for c in cells.values())
        )
        span = cluster_bootstrap([(x, n) for x, n in cells.values()])
        over_a_coin = None if span is None else (span[0] - 0.5, span[1] - 0.5)
        return [
            TestNote(
                key=CheckKey.lane_flag,
                evidence=evidence_of(over_a_coin),
                statistic=TestStatistic.share,
                value=round(led.count / led.total, 4) if led.total else None,
                low=None if span is None else round(span[0], 4),
                high=None if span is None else round(span[1], 4),
                baseline=0.5,
                hit=led,
                season=season,
            )
        ]


def lane_gold(players: list[dict]) -> dict[str, dict[tuple[str, str], tuple[str, float]]]:
    out: dict[str, dict[tuple[str, str], tuple[str, float]]] = defaultdict(dict)
    for p in players:
        if p["role"] and p["champion"] and p["gold_15"] is not None:
            out[p["game"]][p["team"], p["role"]] = (p["champion"], p["gold_15"])
    return out


# the lane model of the players before a time; the times only grow, so each player is added once
class LaneCuts:
    def __init__(self, players: list[dict]) -> None:
        self.players, self.at, self.book = players, 0, LaneBook()
        self.kept: tuple[datetime, CounterDao] | None = None

    def before(self, when: datetime) -> CounterDao:
        if self.kept is None or self.kept[0] != when:
            cut = bisect_left(self.players, when, key=lambda p: p["started_at"])
            if self.kept is not None and cut == self.at:  # no new player: the same model
                self.kept = (when, self.kept[1])
                return self.kept[1]
            self.book.add(self.players[self.at : cut])
            self.at = cut
            self.kept = (when, CounterDao.from_rows(self.book.rows()))
        return self.kept[1]


def score_lanes(played: Played, teams: list[str], lanes: LaneHits) -> None:
    if played.lane_counts is None:
        return
    for role in ROLES:
        seats = [played.lanes[team, role] for team in teams if (team, role) in played.lanes]
        for champion, gold in seats:
            for other, theirs in seats:
                edges = lane_edges(played.lane_counts, role, other) if other != champion else {}
                if (edge := edges.get(champion)) and edge.edge >= EDGE_GOLD and gold != theirs:
                    lanes.add(played.season, played.series, led=gold > theirs)
