import logging
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import polars as pl

from lol_draft.engine.tables import Tables
from lol_draft.ingest.feed import GameFeed, parse_feed
from lol_draft.ingest.meta import Meta
from lol_draft.ingest.roles import game_roles, vote
from lol_draft.order import ORDER

log = logging.getLogger(__name__)

PLACEHOLDER = r"(?i)test"
_FEED_CHUNK = 4


def read_feeds(meta: Meta, data_dir: Path, workers: int | None) -> list[GameFeed]:
    files = meta.series.join(meta.games.select("series").unique(), on="series", how="semi")
    paths = [data_dir / f for f in files["file"].to_list() if (data_dir / f).exists()]
    valid = set(meta.games["game"].to_list())
    out: list[GameFeed] = []
    if workers == 1:
        results = map(parse_feed, paths)
        for games in results:
            out += [g for g in games if g.game in valid]
        return out
    with ProcessPoolExecutor(max_workers=workers) as pool:
        for games in pool.map(parse_feed, paths, chunksize=_FEED_CHUNK):
            out += [g for g in games if g.game in valid]
    return out


def _feed_frames(feeds: list[GameFeed]) -> dict[str, pl.DataFrame]:
    draft, players, teams = [], [], []
    for g in feeds:
        draft += [
            {"game": g.game, "seq": s.seq, "kind": s.kind, "team": s.team, "champion": s.champion}
            for s in g.draft
        ]
        by_team = defaultdict(list)
        for p in g.players:
            by_team[p.team].append(p)
        for team in by_team.values():
            roles = game_roles(team, g.positions)
            players += [
                {
                    "game": g.game,
                    "player": p.player,
                    "game_role": roles.get(p.player),
                    "net_worth": p.net_worth,
                    "gold_15": p.gold_15,
                    "vision_score": p.vision_score,
                    "wards_cleared": p.wards_cleared,
                    "jungle_top": None
                    if p.jungle_pos_95 is None
                    else p.jungle_pos_95[1] > p.jungle_pos_95[0],
                }
                for p in team
            ]
        teams += [
            {
                "game": g.game,
                "team": t.team,
                "side": t.side,
                "dragons": t.dragons,
                "first_tower": t.first_tower,
                "first_herald": t.first_herald,
                "first_dragon": t.first_dragon,
                "first_blood": t.first_blood,
                "first_grubs": t.first_grubs,
                "minutes": None if g.duration_s is None else g.duration_s / 60,
            }
            for t in g.teams
        ]
    return {
        "draft": pl.DataFrame(
            draft,
            schema={
                "game": pl.String,
                "seq": pl.Int32,
                "kind": pl.String,
                "team": pl.String,
                "champion": pl.String,
            },
        ),
        "players": pl.DataFrame(
            players,
            schema={
                "game": pl.String,
                "player": pl.String,
                "game_role": pl.String,
                "net_worth": pl.Float64,
                "gold_15": pl.Float64,
                "vision_score": pl.Float64,
                "wards_cleared": pl.Int64,
                "jungle_top": pl.Boolean,
            },
        ),
        "teams": pl.DataFrame(
            teams,
            schema={
                "game": pl.String,
                "team": pl.String,
                "side": pl.String,
                "dragons": pl.Int64,
                "first_tower": pl.Boolean,
                "first_herald": pl.Boolean,
                "first_dragon": pl.Boolean,
                "first_blood": pl.Boolean,
                "first_grubs": pl.Boolean,
                "minutes": pl.Float64,
            },
        ),
    }


def assemble(meta: Meta, feeds: list[GameFeed]) -> Tables:
    frames = _feed_frames(feeds)
    when = meta.games.select("game", "started_at", "event", "season", "winner")
    players = (
        meta.rosters.join(frames["players"], on=["game", "player"], how="left")
        .join(when, on="game")
        .with_columns(
            win=pl.col("team") == pl.col("winner"),
            placeholder=pl.col("name").str.contains(PLACEHOLDER),
        )
        .drop("winner")
    )
    players = vote(players).drop("event", "season")
    phases = pl.DataFrame(
        {"seq": [s.seq for s in ORDER], "phase": [s.phase for s in ORDER]},
        schema={"seq": pl.Int32, "phase": pl.Int32},
    )
    picker = players.select("game", "team", "champion", "role")
    draft = (
        frames["draft"]
        .join(phases, on="seq", how="left")
        .join(picker, on=["game", "team", "champion"], how="left")
        .with_columns(role=pl.when(pl.col("kind") == "pick").then("role"))
        .join(when.select("game", "started_at"), on="game")
    )
    first_pick = (
        draft.filter(pl.col("kind") == "pick")
        .sort("seq")
        .group_by("game", maintain_order=True)
        .agg(first_pick_team=pl.col("team").first())
    )
    minutes = frames["teams"].group_by("game").agg(pl.col("minutes").max())
    games = meta.games.join(first_pick, on="game", how="left").join(minutes, on="game", how="left")
    team_sums = players.group_by("game", "team").agg(
        gold_15=pl.when(pl.col("gold_15").null_count() == 0).then(pl.col("gold_15").sum()),
        wards_cleared=pl.col("wards_cleared").sum(),
        vision_score=pl.col("vision_score").sum(),
        jungle_top_start=pl.col("jungle_top").filter(pl.col("game_role") == "jungle").first(),
    )
    teams = (
        frames["teams"]
        .with_columns(dragons_total=pl.col("dragons").sum().over("game"))
        .join(team_sums, on=["game", "team"], how="left")
        .join(when, on="game")
        .with_columns(win=pl.col("team") == pl.col("winner"))
        .drop("winner", "event", "season")
    )
    return Tables(
        games=games,
        draft=draft,
        players=players.drop("jungle_top"),
        teams=teams,
        names=meta.teams,
    )


def build_tables(data_dir: Path, out_dir: Path, workers: int | None = None) -> dict[str, int]:
    meta = Meta.load(data_dir)
    feeds = read_feeds(meta, data_dir, workers)
    log.info("parsed %d games from feeds", len(feeds))
    tables = assemble(meta, feeds)
    tables.save(out_dir)
    return {name: getattr(tables, name).height for name in ("games", "draft", "players", "teams")}
