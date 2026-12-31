from bisect import bisect
from collections import Counter, defaultdict, deque
from collections.abc import Callable, Hashable, Iterable, Iterator
from dataclasses import dataclass
from itertools import groupby
from math import isnan
from operator import itemgetter
from statistics import fmean
from typing import TYPE_CHECKING, Any

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.windows import ALL
from lol_draft.dao.reads.seats import team_rows
from lol_draft.evaluate.base.bootstrap import MIN_CLUSTERS, cluster_statistic
from lol_draft.evaluate.base.study import Study
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import CheckKey, FirstThing, TestStatistic
from lol_draft.services.game.objectives import FIRSTS, measured

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

type Row = dict[str, Any]
type Try = tuple[Hashable, bool, bool, bool]

WINDOW = 20
LEAST = 10
CELL_GAMES = 100
LEAST_CELL = 20
SAID = 200
LEAST_BAND = 50
WIN_BANDS = (0.3, 0.45, 0.55, 0.7)
MIN_SHOWN = 100
DRAWS = 1000
LANE_NAME = 3
POOLED = (FirstThing.tower, FirstThing.herald, FirstThing.dragon, FirstThing.grubs)


@dataclass(frozen=True)
class Claim:
    value: Callable[[Row], float | None]
    entity: Callable[[Row], Hashable] = itemgetter("team")
    cell: Callable[[Row], Hashable] = itemgetter("league", "side")
    scope: Callable[[Row], Hashable] = itemgetter("league")
    window: int | None = WINDOW


def sign(x: float) -> int:
    return (x > 1e-9) - (x < -1e-9)  # noqa: PLR2004


def by_time(rows: Iterable[Row]) -> Iterator[list[Row]]:
    ordered = sorted(rows, key=itemgetter("started_at", "game"))
    for _, together in groupby(ordered, key=itemgetter("started_at")):
        yield list(together)


def walk(rows: Iterable[Row], claim: Claim) -> Iterator[Try]:
    cells: dict[Hashable, deque[float]] = defaultdict(lambda: deque(maxlen=CELL_GAMES))
    said: dict[Hashable, deque[int]] = defaultdict(lambda: deque(maxlen=SAID))
    past: dict[Hashable, deque[tuple[float, bool]]] = defaultdict(
        lambda: deque(maxlen=claim.window)
    )
    bands: dict[int, list[int]] = defaultdict(lambda: [0, 0])
    for together in by_time(r for r in rows if claim.value(r) is not None):
        new = []
        for r in together:
            value = float(claim.value(r) or 0)
            base, mine = cells[claim.cell(r)], past[claim.entity(r)]
            if len(base) < LEAST_CELL:
                new.append((r, value, None, 0, None))
                continue
            residual = value - fmean(base)
            side, band = sign(residual), None
            if len(mine) >= LEAST:
                band = bisect(WIN_BANDS, fmean(w for _, w in mine))
                ours = sign(fmean(x for x, _ in mine))
                everyone = said[claim.scope(r)]
                up, n = bands[band]
                if side and ours and len(everyone) >= LEAST_CELL and n >= LEAST_BAND:
                    yield (
                        r["series"],
                        ours == side,
                        (sum(everyone) >= 0) == (side > 0),
                        (2 * up >= n) == (side > 0),
                    )
            new.append((r, value, residual, side, band))
        for r, value, residual, side, band in new:
            cells[claim.cell(r)].append(value)
            if residual is None:
                continue
            past[claim.entity(r)].append((residual, bool(r["win"])))
            if side:
                said[claim.scope(r)].append(side)
                if band is not None:
                    bands[band][0] += side > 0
                    bands[band][1] += 1


def _gain(clusters: dict[Hashable, list[int]], against: int) -> tuple[float, float, float] | None:
    def gain(picked: list[list[int]]) -> float | None:
        n = sum(c[3] for c in picked)
        return sum(c[0] - c[against] for c in picked) / n if n else None

    return cluster_statistic([[c] for c in clusters.values()], gain, DRAWS)


def scored(key: CheckKey, tries: Iterable[Try], *, strength: bool = True) -> tuple[TestNote, float]:
    clusters: dict[Hashable, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    for series, ours, everyone, same in tries:
        cell = clusters[series]
        cell[0] += ours
        cell[1] += everyone
        cell[2] += same
        cell[3] += 1
    x, y, _, n = (sum(c[i] for c in clusters.values()) for i in range(4))
    span = _gain(clusters, 1) if n >= MIN_SHOWN and len(clusters) >= MIN_CLUSTERS else None
    if span is None:
        return TestNote(key=key, evidence=Evidence.untested, games=n or None), 1.0
    low, high, p = span
    strong = False
    if low > 0 and strength:
        beyond = _gain(clusters, 2)
        strong = beyond is None or beyond[0] <= 0
    note = TestNote(
        key=key,
        evidence=Evidence.repeats if low > 0 else Evidence.history,
        statistic=TestStatistic.share_gain,
        value=round((x - y) / n, 4),
        low=round(low, 4),
        high=round(high, 4),
        hit=Share(count=x, total=n),
        league=Share(count=y, total=n),
        clusters=len(clusters),
        strong_teams=strong,
    )
    return note, p


def _column(column: str) -> Callable[[Row], float | None]:
    def value(r: Row) -> float | None:
        found = r.get(column)
        return None if found is None or isnan(found) else float(found)

    return value


def turret_share(r: Row) -> float | None:
    total = r["towers_total"]
    return r["tower_count"] / total if total else None


ALL_GAMES = {
    CheckKey.macro_dragon_share: Claim(_column("dragon_share")),
    CheckKey.turret_share: Claim(turret_share),
}
TIMELINE = {
    CheckKey.macro_vision: Claim(_column("vision_pm")),
    CheckKey.macro_wards_cleared: Claim(_column("wards_pm")),
    CheckKey.macro_control_wards: Claim(_column("bought_pm")),
    CheckKey.macro_gd15: Claim(_column("gd15")),
    CheckKey.macro_outer_plates: Claim(_column("outer_plates")),
    CheckKey.jungle_start: Claim(_column("jungle_top_start")),
}


def first_tries(rows: list[Row]) -> Iterator[Try]:
    for first in POOLED:
        column = FIRSTS[first]
        taken = {r["game"] for r in rows if r[column]}
        claim = Claim(
            lambda r, column=column, taken=taken: float(r[column]) if r["game"] in taken else None,
            window=None,
        )
        yield from walk(rows, claim)


def lane_tries(rows: Iterable[Row]) -> Iterator[Try]:
    past: dict[str, deque[str]] = defaultdict(lambda: deque(maxlen=WINDOW))
    league: dict[str, deque[str]] = defaultdict(lambda: deque(maxlen=SAID))
    for together in by_time(r for r in rows if r["towers"]):
        lanes = [(r, r["towers"][0][:LANE_NAME]) for r in together]
        for r, lane in lanes:
            mine, everyone = past[r["team"]], league[r["league"]]
            if len(mine) >= LEAST and len(everyone) >= LEAST_CELL:
                usual = Counter(everyone).most_common(1)[0][0] == lane
                yield r["series"], Counter(mine).most_common(1)[0][0] == lane, usual, usual
        for r, lane in lanes:
            past[r["team"]].append(lane)
            league[r["league"]].append(lane)


class TeamNumbers(Study[list[TestNote]]):
    name = "team_numbers"

    def run(self, store: Store) -> list[TestNote]:
        rows = measured(team_rows(store, ALL))
        seen = [r for r in rows if r["detail"]]
        claims = [(k, c, rows) for k, c in ALL_GAMES.items()]
        claims += [(k, c, seen) for k, c in TIMELINE.items()]
        return [
            *(scored(key, walk(among, claim))[0] for key, claim, among in claims),
            scored(CheckKey.first_takes, first_tries(seen))[0],
            scored(CheckKey.turrets, lane_tries(seen), strength=False)[0],
        ]
