from bisect import bisect_left
from collections import defaultdict
from itertools import groupby
from operator import itemgetter
from typing import TYPE_CHECKING

from lol_draft.core.draft.pools import ROLES
from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.windows import ALL
from lol_draft.dao.reads.seats import detail_player_rows
from lol_draft.evaluate.base.bootstrap import cluster_gain
from lol_draft.evaluate.base.notes import evidence_of
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.services.draft.lists.counter_rows import LaneBook
from lol_draft.services.draft.lists.counters import Counters
from lol_draft.services.draft.lists.lanes import EDGE_GOLD, lane_edges

if TYPE_CHECKING:
    from datetime import datetime

    from lol_draft.dao.store import Store

LEAST_LANES = 5


def lane_gold(players: list[dict]) -> dict[int, dict[tuple[str, str], tuple[str, float]]]:
    out: dict[int, dict[tuple[str, str], tuple[str, float]]] = defaultdict(dict)
    for p in players:
        if p["role"] and p["champion"] and p["gold_15"] is not None:
            out[p["game"]][p["team"], p["role"]] = (p["champion"], p["gold_15"])
    return out


class LaneCuts:
    def __init__(self, players: list[dict]) -> None:
        self.players, self.at, self.book = players, 0, LaneBook()
        self.kept: tuple[datetime, Counters] | None = None

    def before(self, when: datetime) -> Counters:
        if self.kept is None or self.kept[0] != when:
            cut = bisect_left(self.players, when, key=lambda p: p["started_at"])
            if self.kept is not None and cut == self.at:
                self.kept = (when, self.kept[1])
                return self.kept[1]
            self.book.add(self.players[self.at : cut])
            self.at = cut
            self.kept = (when, Counters.from_rows(self.book.rows()))
        return self.kept[1]


class Leads:
    def __init__(self) -> None:
        self.found: dict[str, list[float]] = defaultdict(lambda: [0.0, 0])

    def of(self, player: str) -> float | None:
        total, games = self.found[player]
        return total / games if games >= LEAST_LANES else None

    def add(self, player: str, lead: float) -> None:
        cell = self.found[player]
        cell[0] += lead
        cell[1] += 1


def lane_tries(players: list[dict]) -> dict[int, list[int]]:
    rows = sorted(players, key=itemgetter("started_at", "game"))
    gold, cuts, leads = lane_gold(rows), LaneCuts(rows), Leads()
    seats: dict[tuple[int, str], dict[str, dict]] = defaultdict(dict)
    for r in rows:
        if r["role"] and r["champion"] and r["gold_15"] is not None:
            seats[r["game"], r["role"]][r["team"]] = r
    out: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0])
    for when, group in groupby(rows, key=itemgetter("started_at")):
        games = {r["game"]: r["series"] for r in group}
        lanes = [
            (series, game, role, list(seats[game, role].values()))
            for game, series in games.items()
            for role in ROLES
            if len(seats.get((game, role), {})) == 2  # noqa: PLR2004
        ]
        counts = cuts.before(when.replace(hour=0, minute=0, second=0, microsecond=0))
        for series, _, role, (one, two) in lanes:
            for mine, other in ((one, two), (two, one)):
                if mine["champion"] == other["champion"] or mine["gold_15"] == other["gold_15"]:
                    continue
                edge = lane_edges(counts, role, other["champion"]).get(mine["champion"])
                ahead, behind = leads.of(mine["player"]), leads.of(other["player"])
                if edge is None or edge.edge < EDGE_GOLD or ahead is None or behind is None:
                    continue
                if ahead != behind:
                    led = mine["gold_15"] > other["gold_15"]
                    cell = out[series]
                    cell[0] += led
                    cell[1] += led == (ahead > behind)
                    cell[2] += 1
        for _, game, role, (one, two) in lanes:
            lead = gold[game][one["team"], role][1] - gold[game][two["team"], role][1]
            leads.add(one["player"], lead)
            leads.add(two["player"], -lead)
    return out


class Lanes(NoteStudy):
    name = "lane_flag"
    hackathon_only = True

    def note(self, store: Store) -> TestNote:
        cells = list(lane_tries(detail_player_rows(store, ALL)).values())
        x, y, n = (sum(c[i] for c in cells) for i in range(3))
        span = cluster_gain([(a, k, b, k) for a, b, k in cells], draws=1000)
        if span is None or not n:
            return TestNote(key=CheckKey.lane_flag, evidence=Evidence.untested)
        return TestNote(
            key=CheckKey.lane_flag,
            evidence=evidence_of(span),
            statistic=TestStatistic.share_gain,
            value=round((x - y) / n, 4),
            low=round(span[0], 4),
            high=round(span[1], 4),
            hit=Share(count=x, total=n),
            league=Share(count=y, total=n),
            clusters=len(cells),
        )
