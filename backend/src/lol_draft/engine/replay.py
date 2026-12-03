from collections import defaultdict
from typing import Literal

import polars as pl
from pydantic import BaseModel

from lol_draft.engine.board import TOP, PickOrder, board_context, options
from lol_draft.engine.evidence import Rate, wilson
from lol_draft.engine.rules import ActionIn, GameIn, RuleError, SeriesIn, series_state
from lol_draft.engine.tables import Tables
from lol_draft.order import ORDER

LATE_GAME = 3
type Bucket = Literal["G1-2", "G3+", "all"]
type Key = tuple[Literal["pick", "ban"], Bucket, int | None]


class HitRow(BaseModel):
    """Top-6 hits: the real action among the six names shown at its step, as_of = game start."""

    list_name: str
    kind: Literal["pick", "ban"]
    bucket: Bucket
    pick_number: int | None  # 1-10 within the game; None for the whole bucket
    hits: Rate
    low: float
    high: float


def _actions(rows: pl.DataFrame) -> list[ActionIn]:
    by_seq = {r["seq"]: r for r in rows.iter_rows(named=True)}
    out = []
    for step in ORDER:
        r = by_seq.get(step.seq)
        out.append(
            ActionIn(
                kind=step.kind, team=r["team"] if r else "", champion=r["champion"] if r else None
            )
        )
    return out


def replay(t: Tables, season: int, pick_order: PickOrder) -> list[HitRow]:
    games = t.games.filter(pl.col("season") == season).drop_nulls(["winner", "first_pick_team"])
    games = games.sort("started_at", "game_number")
    drafts = {g: rows.sort("seq") for (g,), rows in t.draft.group_by("game")}
    played: dict[str, list[GameIn]] = defaultdict(list)  # series -> earlier games
    tally: dict[Key, list[int]] = defaultdict(lambda: [0, 0])
    for g in games.iter_rows(named=True):
        blue, red, first = g["blue"], g["red"], g["first_pick_team"]
        second = red if first == blue else blue
        actions = _actions(drafts.get(g["game"], pl.DataFrame()))
        for a, step in zip(actions, ORDER, strict=True):
            a.team = first if step.slot == "A" else second
        ctx = board_context(t, (blue, red), g["started_at"])
        earlier = played[g["series"]]
        bucket: Bucket = "G1-2" if g["game_number"] < LATE_GAME else "G3+"
        picks = 0
        for i, action in enumerate(actions):
            if action.kind == "pick":
                picks += 1
            if action.champion is None:
                continue
            current = GameIn(blue=blue, red=red, first_pick=first, actions=actions[:i])
            try:
                state = series_state(
                    SeriesIn(teams=(blue, red), best_of=5, games=[*earlier, current])
                )
            except RuleError:
                continue  # a recorded draft that breaks the rules: not scored
            shown = [o.champion for o in options(ctx, state, pick_order)[:TOP]]
            keys: list[Key] = [(action.kind, bucket, None), (action.kind, "all", None)]
            if action.kind == "pick":
                keys.append(("pick", "all", picks))
            for key in keys:
                tally[key][0] += action.champion in shown
                tally[key][1] += 1
        earlier.append(
            GameIn(blue=blue, red=red, first_pick=first, actions=actions, winner=g["winner"])
        )
    rows = []
    for (kind, bucket, number), (x, n) in sorted(
        tally.items(), key=lambda kv: (kv[0][0], kv[0][1], kv[0][2] or 0)
    ):
        low, high = wilson(x, n)
        rows.append(
            HitRow(
                list_name=pick_order,
                kind=kind,
                bucket=bucket,
                pick_number=number,
                hits=Rate(x=x, n=n, unit="actions"),
                low=round(low, 4),
                high=round(high, 4),
            )
        )
    return rows
