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


def lane_table(t: Tables, as_of: datetime) -> pl.DataFrame:
    """Per role, champion and lane opponent: meetings, games behind at 15, summed gold edge."""
    rows = (
        t.before(as_of)
        .players.drop_nulls(["role", "gold_15", "champion"])
        .select("game", "team", "role", "champion", "gold_15")
    )
    return (
        rows.join(rows, on=["game", "role"], suffix="_y")
        .filter(pl.col("team") != pl.col("team_y"))
        .with_columns(edge=pl.col("gold_15_y") - pl.col("gold_15"))
        .group_by("role", "champion", pl.col("champion_y").alias("opponent"))
        .agg(n=pl.len(), behind=(pl.col("edge") > 0).sum(), total=pl.col("edge").sum())
    )


def lane_counters(t: Tables, as_of: datetime, role: str, champion: str) -> list[LaneCounter]:
    """Opponents in the role that met `champion` 3+ times and led its lane by +250 gold at 15."""
    # the hosted bundle carries the table precomputed at the end of the data
    table = t.lanes if t.lanes is not None else lane_table(t, as_of)
    counters = (
        table.filter((pl.col("role") == role) & (pl.col("champion") == champion))
        .filter(pl.col("n") >= MIN_MEETINGS)
        .with_columns(shrunk=pl.col("total") / (pl.col("n") + PSEUDO_GAMES))
        .filter(pl.col("shrunk") >= EDGE_GOLD)
        .sort(["shrunk", "opponent"], descending=[True, False])
    )
    return [
        LaneCounter(
            champion=r["opponent"],
            behind=Rate(x=r["behind"], n=r["n"], unit="games"),
            edge_gold=round(r["shrunk"]),
        )
        for r in counters.iter_rows(named=True)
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
