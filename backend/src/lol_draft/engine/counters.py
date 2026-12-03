from datetime import datetime

import polars as pl
from pydantic import BaseModel

from lol_draft.engine.evidence import Rate
from lol_draft.engine.tables import Tables

# 15-answers-left: thresholds set once before looking at outcomes, never tuned
EDGE_GOLD = 250
PSEUDO_GAMES = 5
MIN_MEETINGS = 3


class LaneCounter(BaseModel):
    champion: str
    behind: Rate  # games the picked champion was behind at 15 against this one
    edge_gold: int  # mean lane gold edge at 15, shrunk with 5 pseudo-games at 0


def lane_counters(t: Tables, as_of: datetime, role: str, champion: str) -> list[LaneCounter]:
    """Opponents in the role that met `champion` 3+ times and led its lane by +250 gold at 15."""
    rows = (
        t.before(as_of)
        .players.drop_nulls(["role", "gold_15", "champion"])
        .select("game", "team", "role", "champion", "gold_15")
    )
    mine = rows.filter((pl.col("role") == role) & (pl.col("champion") == champion))
    meetings = (
        mine.join(rows, on=["game", "role"], suffix="_y")
        .filter(pl.col("team") != pl.col("team_y"))
        .with_columns(edge=pl.col("gold_15_y") - pl.col("gold_15"))
    )
    counters = (
        meetings.group_by("champion_y")
        .agg(n=pl.len(), behind=(pl.col("edge") > 0).sum(), total=pl.col("edge").sum())
        .filter(pl.col("n") >= MIN_MEETINGS)
        .with_columns(shrunk=pl.col("total") / (pl.col("n") + PSEUDO_GAMES))
        .filter(pl.col("shrunk") >= EDGE_GOLD)
        .sort(["shrunk", "champion_y"], descending=[True, False])
    )
    return [
        LaneCounter(champion=c, behind=Rate(x=behind, n=n, unit="games"), edge_gold=round(shrunk))
        for c, n, behind, _, shrunk in counters.iter_rows()
    ]


def main_role(t: Tables, as_of: datetime, champion: str) -> str | None:
    roles = (
        t.before(as_of)
        .players.filter(pl.col("champion") == champion)
        .drop_nulls("role")
        .group_by("role")
        .len()
        .sort(["len", "role"], descending=[True, False])
    )
    return None if roles.is_empty() else roles["role"][0]
