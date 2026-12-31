from collections import Counter, defaultdict
from itertools import groupby
from operator import itemgetter
from typing import TYPE_CHECKING

from lol_draft.core.maps import in_ward_gap
from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.windows import ALL
from lol_draft.dao.reads.seats import detail_team_rows
from lol_draft.dao.reads.spots import game_spots
from lol_draft.evaluate.base.bootstrap import cluster_gain
from lol_draft.evaluate.base.notes import evidence_of
from lol_draft.evaluate.base.study import Study
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import CheckKey, MapKind, TestStatistic

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

KEYS = {
    MapKind.wards: CheckKey.maps_wards,
    MapKind.kills: CheckKey.maps_kills,
    MapKind.deaths: CheckKey.maps_deaths,
}
SPOTS = 5
LEAST_GAMES = 5


class Cells:
    def __init__(self) -> None:
        self.spots: Counter[int] = Counter()
        self.games = 0

    def add(self, spots: Counter[int]) -> None:
        self.spots += spots
        self.games += 1


def above_league(own: Cells, league: Cells, inside: Cells) -> tuple[list[int], Counter[int]]:
    others, games = league.spots - inside.spots, league.games - inside.games
    if not games or not others:
        return [], others
    gap = {c: own.spots[c] / own.games - others[c] / games for c in own.spots | others}
    top = sorted(gap, key=lambda c: (-gap[c], c))[:SPOTS]
    return [c for c in top if gap[c] > 0], others


def spot_tries(
    rows: list[dict], spots: dict[tuple[int, str], Counter[int]]
) -> dict[int, list[float]]:
    own: dict[str, Cells] = defaultdict(Cells)
    league: dict[str, Cells] = defaultdict(Cells)
    inside: dict[tuple[str, str], Cells] = defaultdict(Cells)
    out: dict[int, list[float]] = defaultdict(lambda: [0, 0, 0.0])
    ordered = sorted(
        (r for r in rows if (r["game"], r["team"]) in spots),
        key=itemgetter("started_at", "game"),
    )
    for _, group in groupby(ordered, key=itemgetter("started_at")):
        together = list(group)
        for r in together:
            team, name = r["team"], r["league"]
            if own[team].games < LEAST_GAMES:
                continue
            top, others = above_league(own[team], league[name], inside[name, team])
            if not others:
                continue
            now = spots[r["game"], team]
            cell = out[r["series"]]
            cell[0] += sum(now[c] for c in top)
            cell[1] += now.total()
            cell[2] += now.total() * sum(others[c] for c in top) / others.total()
        for r in together:
            found = spots[r["game"], r["team"]]
            for held in (own[r["team"]], league[r["league"]], inside[r["league"], r["team"]]):
                held.add(found)
    return out


def spot_note(key: CheckKey, by_series: dict[int, list[float]]) -> TestNote:
    cells = list(by_series.values())
    x, n, expected = (sum(c[i] for c in cells) for i in range(3))
    span = cluster_gain([(a, int(b), c, int(b)) for a, b, c in cells], draws=1000)
    if span is None or not n:
        return TestNote(key=key, evidence=Evidence.untested)
    return TestNote(
        key=key,
        evidence=evidence_of(span),
        statistic=TestStatistic.share_gain,
        value=round((x - expected) / n, 4),
        low=round(span[0], 4),
        high=round(span[1], 4),
        hit=Share(count=int(x), total=int(n)),
        league=Share(count=round(expected), total=int(n)),
        clusters=len(cells),
    )


class Maps(Study[list[TestNote]]):
    name = "maps"
    hackathon_only = True

    def run(self, store: Store) -> list[TestNote]:
        rows = detail_team_rows(store, ALL)
        out = []
        for kind, key in KEYS.items():
            spots = {}
            for at, found in game_spots(store, kind).items():
                cells: Counter[int] = Counter()
                for (cell, _), n in found.items():
                    cells[cell] += n
                spots[at] = cells
            among = [
                r for r in rows if not (kind == MapKind.wards and in_ward_gap(r["started_at"]))
            ]
            out.append(spot_note(key, spot_tries(among, spots)))
        return out
