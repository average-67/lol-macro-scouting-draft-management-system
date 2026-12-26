# Does a trait repeat at the player's next event beyond win share? For each trait, the player's
# mean over an event (8+ games of the measure) is taken from the mean of his role in that event;
# each pair of consecutive events of one player gives (earlier, later) values with the win share
# of each event taken out; the test is the Spearman correlation of the pairs whose later event is
# in the latest season, with whole players resampled. Benjamini-Hochberg over the traits, 5%:
# a trait repeats when it passes and its interval is above 0.

from collections import Counter, defaultdict
from dataclasses import dataclass
from itertools import pairwise
from statistics import fmean
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence
from lol_draft.core.traits import MIN_GAMES, SPECS
from lol_draft.core.windows import ALL
from lol_draft.dao.build_reads.units import detail_player_rows
from lol_draft.evaluate.bootstrap import benjamini_hochberg, cluster_statistic, spearman
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.schemas.evaluation import TestNote
from lol_draft.services.traits import measures

if TYPE_CHECKING:
    from datetime import datetime

    from sqlalchemy import Engine

DRAWS = 500
Q = 0.05
MIN_CELL = 2  # players of a role in an event a mean is taken from
MIN_PAIRS = 10  # fewer pairs have no correlation worth reading


@dataclass(frozen=True, slots=True)
class Pair:
    player: str
    season: int
    before: tuple[float, float]  # demeaned value, win share
    after: tuple[float, float]


type Key = tuple[str, str]  # player, event


# (player, event) -> his mean less the mean of his role in the event, and his win share. `until`:
# a player's games of an event from his next event's first game on are not counted
def values(
    rows: list[dict], measure: str, found: dict, until: dict[Key, datetime] | None = None
) -> dict[Key, tuple[float, float]]:
    cells: dict[Key, list[float]] = defaultdict(list)
    wins: dict[Key, list[float]] = defaultdict(list)
    roles: dict[Key, Counter[str]] = defaultdict(Counter)
    for r in rows:
        key = (r["player"], r["event"])
        if until and key in until and r["started_at"] >= until[key]:
            continue
        roles[key][r["role"]] += 1
        wins[key].append(float(bool(r["win"])))
        if (v := found[r["game"], r["player"]].get(measure)) is not None:
            cells[key].append(v)
    means = {k: fmean(v) for k, v in cells.items() if len(v) >= MIN_GAMES}
    role_of = {k: roles[k].most_common(1)[0][0] for k in means}
    peers: dict[tuple[str, str], list[float]] = defaultdict(list)
    for (player, event), m in means.items():
        peers[event, role_of[player, event]].append(m)
    out = {}
    for key, m in means.items():
        cell = peers[key[1], role_of[key]]
        if len(cell) >= MIN_CELL:
            out[key] = (m - fmean(cell), fmean(wins[key]))
    return out


# Events overlap: the games of the earlier event a player played after his next event began are not
# history for it, so the value before counts only the games up to that start.
def pairs(rows: list[dict], measure: str, found: dict) -> list[Pair]:
    rows = [r for r in rows if r["role"] and not r["placeholder"]]
    first: dict[str, dict[str, dict]] = defaultdict(dict)  # player -> event -> his first game
    for r in rows:
        first[r["player"]].setdefault(r["event"], r)
    full = values(rows, measure, found)
    steps = [
        (player, a, b)
        for player, events in first.items()
        for a, b in pairwise(e for e in events if (player, e) in full)
    ]
    until = {(player, a): first[player][b]["started_at"] for player, a, b in steps}
    cut = values(rows, measure, found, until)
    return [
        Pair(player, first[player][b]["season"], cut[player, a], full[player, b])
        for player, a, b in steps
        if (player, a) in cut
    ]


# the values with the least-squares line on `control` taken out
def residuals(observations: list[float], control: list[float]) -> list[float]:
    mv, mc = fmean(observations), fmean(control)
    var = sum((c - mc) ** 2 for c in control)
    slope = (
        sum((c - mc) * (v - mv) for c, v in zip(control, observations, strict=True)) / var
        if var
        else 0.0
    )
    return [v - mv - slope * (c - mc) for c, v in zip(control, observations, strict=True)]


def correlation(found: list[Pair]) -> float | None:
    if len(found) < MIN_PAIRS:
        return None
    before = residuals([p.before[0] for p in found], [p.before[1] for p in found])
    after = residuals([p.after[0] for p in found], [p.after[1] for p in found])
    return spearman(list(zip(before, after, strict=True)))


def resampled(found: list[Pair]) -> tuple[float, float, float, float] | None:
    by_player: dict[str, list[Pair]] = defaultdict(list)
    for p in found:
        by_player[p.player].append(p)
    rho = correlation(found)
    span = cluster_statistic([by_player[n] for n in sorted(by_player)], correlation, DRAWS)
    return None if rho is None or span is None else (rho, *span)


def traits_tests(build: Engine) -> list[TestNote]:
    with build.connect() as conn:
        rows = detail_player_rows(conn, ALL)
    return repeat_tests(rows, measures(rows), {CheckKey(f"trait_{s.key}"): s.key for s in SPECS})


# one family of measures (`found`: by game and player), corrected for its own number of tests
def repeat_tests(rows: list[dict], found: dict, keys: dict[CheckKey, str]) -> list[TestNote]:
    latest = max((r["season"] for r in rows if r["season"] is not None), default=None)
    scored: list[tuple[CheckKey, list[Pair], tuple[float, float, float, float] | None]] = []
    for key, measure in keys.items():
        mine = [p for p in pairs(rows, measure, found) if p.season == latest]
        scored.append((key, mine, resampled(mine) if mine else None))
    passed = benjamini_hochberg([s[3] if s else None for _, _, s in scored], Q)
    out = []
    for (key, mine, stats), ok in zip(scored, passed, strict=True):
        if stats is None:
            out.append(TestNote(key=key, evidence=Evidence.untested, season=latest))
            continue
        rho, low, high, _ = stats
        out.append(
            TestNote(
                key=key,
                evidence=Evidence.repeats if ok and low > 0 else Evidence.history,
                statistic=TestStatistic.correlation,
                value=round(rho, 4),
                low=round(low, 4),
                high=round(high, 4),
                pairs=len(mine),
                players=len({p.player for p in mine}),
                season=latest,
            )
        )
    return out
