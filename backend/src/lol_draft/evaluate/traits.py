# Does a player's trait repeat at his next event beyond his win share? For each trait, the player's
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
from lol_draft.core.stats import cluster_statistic
from lol_draft.core.traits import MIN_GAMES, SPECS, TraitSpec, residuals, spearman
from lol_draft.core.windows import ALL
from lol_draft.dao.build_reads import player_rows
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.schemas.reference import TestNote
from lol_draft.services.traits import measures

if TYPE_CHECKING:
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


def pairs(rows: list[dict], spec: TraitSpec, found: dict) -> list[Pair]:
    cells: dict[tuple[str, str], list[float]] = defaultdict(list)
    wins: dict[tuple[str, str], list[float]] = defaultdict(list)
    roles: dict[tuple[str, str], Counter[str]] = defaultdict(Counter)
    season: dict[str, int] = {}
    order: dict[str, dict[str, None]] = defaultdict(dict)
    for r in rows:
        if r["placeholder"] or not r["role"]:
            continue
        key = (r["player"], r["event"])
        order[r["player"]].setdefault(r["event"])
        season[r["event"]] = r["season"]
        roles[key][r["role"]] += 1
        wins[key].append(float(bool(r["win"])))
        if (v := found[r["game"], r["player"]].get(spec.key)) is not None:
            cells[key].append(v)
    means = {k: fmean(v) for k, v in cells.items() if len(v) >= MIN_GAMES}
    role_of = {k: roles[k].most_common(1)[0][0] for k in means}
    peers: dict[tuple[str, str], list[float]] = defaultdict(list)
    for (player, event), m in means.items():
        peers[event, role_of[player, event]].append(m)

    def value(player: str, event: str) -> tuple[float, float]:
        mean = means[player, event] - fmean(peers[event, role_of[player, event]])
        return mean, fmean(wins[player, event])

    out = []
    for player, events in order.items():
        kept = [
            e
            for e in events
            if (player, e) in means and len(peers[e, role_of[player, e]]) >= MIN_CELL
        ]
        out += [
            Pair(player, season[b], value(player, a), value(player, b)) for a, b in pairwise(kept)
        ]
    return out


def correlation(found: list[Pair]) -> float | None:
    if len(found) < MIN_PAIRS:
        return None
    before = residuals([p.before[0] for p in found], [p.before[1] for p in found])
    after = residuals([p.after[0] for p in found], [p.after[1] for p in found])
    return spearman(before, after)


def resampled(found: list[Pair]) -> tuple[float, float, float, float] | None:
    by_player: dict[str, list[Pair]] = defaultdict(list)
    for p in found:
        by_player[p.player].append(p)
    rho = correlation(found)
    span = cluster_statistic([by_player[n] for n in sorted(by_player)], correlation, DRAWS)
    return None if rho is None or span is None else (rho, *span)


def traits_tests(build: Engine) -> list[TestNote]:
    with build.connect() as conn:
        rows = player_rows(conn, ALL)
    found = measures(rows)
    latest = max((r["season"] for r in rows if r["season"] is not None), default=None)
    scored: list[tuple[TraitSpec, list[Pair], tuple[float, float, float, float] | None]] = []
    for spec in SPECS:
        mine = [p for p in pairs(rows, spec, found) if p.season == latest]
        scored.append((spec, mine, resampled(mine) if mine else None))
    # Benjamini-Hochberg: the largest rank i with p(i) <= q i / m passes, and every smaller p
    ps = sorted(s[3] for _, _, s in scored if s)
    cut = max((p for i, p in enumerate(ps, 1) if p <= Q * i / len(ps)), default=0.0)
    out = []
    for spec, mine, stats in scored:
        key = CheckKey(f"trait_{spec.key}")
        if stats is None:
            out.append(TestNote(key=key, evidence=Evidence.untested, season=latest))
            continue
        rho, low, high, p = stats
        out.append(
            TestNote(
                key=key,
                evidence=Evidence.repeats if p <= cut and low > 0 else Evidence.history,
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
