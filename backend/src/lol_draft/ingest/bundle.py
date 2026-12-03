import json
from dataclasses import dataclass
from datetime import timedelta
from pathlib import Path

import polars as pl

from lol_draft.engine.counters import lane_table
from lol_draft.engine.macro import Macro, build_macro
from lol_draft.engine.tables import NAMES, Tables

# per-game columns the hosted bundle keeps: names, roles, champions, sides, results
PLAYER_COLUMNS = (
    "game",
    "team",
    "player",
    "name",
    "champion",
    "role",
    "game_role",
    "placeholder",
    "win",
    "started_at",
)
TEAM_COLUMNS = ("game", "team", "side", "win", "minutes", "started_at")
MACRO_FILE = "macro.json"
LANES_FILE = "lanes.parquet"


@dataclass(frozen=True)
class Bundle:
    tables: Tables
    macro: dict[str, Macro]


def _keys(values: list[str], prefix: str) -> dict[str, str]:
    """Opaque keys in first-seen order: g1, g2, ... never a GRID ID."""
    return {v: f"{prefix}{i}" for i, v in enumerate(dict.fromkeys(values), start=1)}


def _swap(frame: pl.DataFrame, columns: dict[str, dict[str, str]]) -> pl.DataFrame:
    return frame.with_columns(
        pl.col(c).replace_strict(m, default=None, return_dtype=pl.String)
        for c, m in columns.items()
        if c in frame.columns
    )


def write_bundle(t: Tables, out: Path) -> None:
    """The hosted data: opaque keys, no box scores; macro and lane meetings precomputed."""
    end = t.end()
    if end is None:
        msg = "no games to bundle"
        raise ValueError(msg)
    now = end + timedelta(seconds=1)
    games = t.games.sort("started_at", "game_number")
    game_keys = _keys(games["game"].to_list(), "g")
    series_keys = _keys(games["series"].to_list(), "s")
    team_keys = _keys(
        [*games["blue"].to_list(), *games["red"].to_list(), *t.names["team"].to_list()], "t"
    )
    player_keys = _keys(t.players.sort("started_at")["player"].to_list(), "p")
    teams = dict.fromkeys(("team", "blue", "red", "winner", "first_pick_team"), team_keys)
    ids = {"game": game_keys, "series": series_keys, "player": player_keys, **teams}
    slim = Tables(
        games=_swap(games, ids),
        draft=_swap(t.draft, ids),
        players=_swap(t.players.select(PLAYER_COLUMNS), ids),
        teams=_swap(t.teams.select(TEAM_COLUMNS), ids),
        names=_swap(t.names, ids),
    )
    slim.save(out)
    lane_table(t, now).write_parquet(out / LANES_FILE)
    macro = {}
    for team in t.names["team"].to_list():
        line = build_macro(t, team, now)
        if line is not None:
            macro[team_keys[team]] = line.model_dump(mode="json")
    (out / MACRO_FILE).write_text(json.dumps(macro, sort_keys=True))


def load_bundle(folder: Path) -> Bundle:
    frames = {name: pl.read_parquet(folder / f"{name}.parquet") for name in NAMES}
    tables = Tables(**frames, lanes=pl.read_parquet(folder / LANES_FILE))
    raw = json.loads((folder / MACRO_FILE).read_text())
    return Bundle(tables=tables, macro={k: Macro.model_validate(v) for k, v in raw.items()})
