from collections import defaultdict
from dataclasses import dataclass
from math import exp

import polars as pl
from pydantic import BaseModel

from lol_draft.engine.evidence import Rate, wilson
from lol_draft.engine.strength import SeasonRecords
from lol_draft.engine.tables import Tables

K_CHAMPION = 67  # pseudo-games at 50% on a champion's win rate
NEWTON_STEPS = 25
NOTHING = "the draft adds nothing measurable"
SOMETHING = "the draft adds a measurable edge"


class GateRow(BaseModel):
    """Walk-forward: the better season record against record plus draft, games called right."""

    season: int
    record_only: Rate
    record_plus_draft: Rate | None  # needs a previous season to fit on
    verdict: str


@dataclass
class _Called:
    season: int
    record: float  # blue season win share minus red's
    draft: float  # blue picks' shrunk win rates minus red's
    blue_won: bool


def _strength(champ: dict[str, list[int]], picks: list[str]) -> float:
    return sum((champ[c][0] + K_CHAMPION / 2) / (champ[c][1] + K_CHAMPION) for c in picks)


def _games(t: Tables) -> list[_Called]:
    """Every game whose two teams both have a season record, features from earlier games only."""
    games = t.games.drop_nulls("winner").sort("started_at", "game_number")
    picks: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    for g, team, champion in (
        t.draft.filter(pl.col("kind") == "pick")
        .drop_nulls("champion")
        .select("game", "team", "champion")
        .iter_rows()
    ):
        picks[g][team].append(champion)
    records = SeasonRecords()
    champ: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    out = []
    for g in games.iter_rows(named=True):
        season, blue, red, winner = g["season"], g["blue"], g["red"], g["winner"]
        rb, rr = records.rate(season, blue), records.rate(season, red)
        drafted = picks.get(g["game"], {})

        if rb.n and rr.n and rb.share != rr.share:
            out.append(
                _Called(
                    season=season,
                    record=(rb.share or 0.0) - (rr.share or 0.0),
                    draft=_strength(champ, drafted.get(blue, []))
                    - _strength(champ, drafted.get(red, [])),
                    blue_won=winner == blue,
                )
            )
        records.add(season, g["league"], blue, red, winner)
        for team in (blue, red):
            for c in drafted.get(team, []):
                champ[c][0] += team == winner
                champ[c][1] += 1
    return out


def fit(rows: list[_Called]) -> tuple[float, float]:
    """Logistic P(blue) = s(a·record + b·draft), no intercept: Newton on the 2x2 system."""
    a = b = 0.0
    for _ in range(NEWTON_STEPS):
        ga = gb = haa = hab = hbb = 0.0
        for r in rows:
            p = 1 / (1 + exp(-(a * r.record + b * r.draft)))
            e, w = r.blue_won - p, p * (1 - p)
            ga += e * r.record
            gb += e * r.draft
            haa += w * r.record**2
            hab += w * r.record * r.draft
            hbb += w * r.draft**2
        det = haa * hbb - hab**2
        if det <= 0:
            break
        a += (hbb * ga - hab * gb) / det
        b += (haa * gb - hab * ga) / det
    return a, b


def win_gate(t: Tables) -> list[GateRow]:
    called = _games(t)
    seasons = sorted({r.season for r in called})
    out = []
    for season in seasons:
        rows = [r for r in called if r.season == season]
        record = Rate(x=sum((r.record > 0) == r.blue_won for r in rows), n=len(rows), unit="games")
        earlier = [r for r in called if r.season == season - 1]
        if not earlier:
            out.append(
                GateRow(season=season, record_only=record, record_plus_draft=None, verdict=NOTHING)
            )
            continue
        a, b = fit(earlier)
        both = Rate(
            x=sum((a * r.record + b * r.draft > 0) == r.blue_won for r in rows),
            n=len(rows),
            unit="games",
        )
        low, _ = wilson(both.x, both.n)
        _, high = wilson(record.x, record.n)
        out.append(
            GateRow(
                season=season,
                record_only=record,
                record_plus_draft=both,
                verdict=SOMETHING if low > high else NOTHING,
            )
        )
    return out
