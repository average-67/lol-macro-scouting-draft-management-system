from collections import Counter
from datetime import datetime

import polars as pl

from lol_draft.engine.models import Window
from lol_draft.engine.tables import Tables

WINDOW_PATCHES = 2
THIN_WINDOW = 15


def patch_key(patch: str) -> tuple[int, ...]:
    return tuple(int(part) if part.isdigit() else 0 for part in patch.split("."))


def board_window(t: Tables, as_of: datetime) -> Window:
    """The latest patch played before as_of, in any league, and the patch before it (14-banmeta)."""
    games = t.before(as_of).games.drop_nulls("patch").sort("started_at")
    if games.is_empty():
        return Window(patches=[], leagues=[], games=0, thin=True, up_to=as_of)
    ordered = sorted(games["patch"].unique().to_list(), key=patch_key)
    end = ordered.index(games["patch"][-1]) + 1
    patches = ordered[max(0, end - WINDOW_PATCHES) : end]
    inside = games.filter(pl.col("patch").is_in(patches))
    return Window(
        patches=patches,
        leagues=sorted(inside["league"].unique().to_list()),
        games=inside.height,
        thin=inside.height < THIN_WINDOW,
        up_to=as_of,
    )


def window_draft(t: Tables, w: Window) -> pl.DataFrame:
    games = t.before(w.up_to).games.filter(pl.col("patch").is_in(w.patches)).select("game")
    return t.before(w.up_to).draft.join(games, on="game", how="semi")


def likely_counts(t: Tables, w: Window) -> dict[str, dict[str, int]]:
    """Picks per role and champion in the window."""
    picks = window_draft(t, w).filter((pl.col("kind") == "pick") & pl.col("role").is_not_null())
    out: dict[str, dict[str, int]] = {}
    for (role,), rows in picks.group_by("role"):
        out[str(role)] = dict(Counter(rows["champion"].to_list()))
    return out


def presence(t: Tables, w: Window) -> tuple[dict[str, int], int]:
    """Games in which each champion was picked or banned, and the window's games."""
    rows = window_draft(t, w).drop_nulls("champion").unique(["game", "champion"])
    return dict(Counter(rows["champion"].to_list())), w.games


def ban_rates(t: Tables, w: Window, *, phase1: bool = False) -> tuple[dict[str, int], int]:
    rows = window_draft(t, w).filter((pl.col("kind") == "ban") & pl.col("champion").is_not_null())
    if phase1:
        rows = rows.filter(pl.col("phase") == 1)
    rows = rows.unique(["game", "champion"])
    return dict(Counter(rows["champion"].to_list())), w.games


def likely_label(x: int, n: int, w: Window) -> str:
    span = w.patches[0] if len(w.patches) == 1 else f"{w.patches[0]}-{w.patches[-1]}"
    return f"{x}/{n} games on patches {span}, all leagues"
