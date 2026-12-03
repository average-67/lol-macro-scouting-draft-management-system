import re
from dataclasses import dataclass
from pathlib import Path
from typing import Self

import polars as pl


def league_of(event: str) -> str:
    return event.split(" - ", 1)[0].strip()


def season_of(event: str) -> int | None:
    found = re.findall(r"\b(20\d\d)\b", event)
    return int(found[-1]) if found else None


def _read(path: Path) -> pl.DataFrame:
    return pl.read_csv(path, infer_schema=False)


@dataclass(frozen=True, slots=True)
class Meta:
    """The starter data's CSVs: valid LoL games with their series, and who played what."""

    games: pl.DataFrame
    rosters: pl.DataFrame
    series: pl.DataFrame
    teams: pl.DataFrame

    @classmethod
    def load(cls, data_dir: Path) -> Self:
        series = _read(data_dir / "lol/series.csv").select(
            series="series_id", event="event", stage="stage", file="file"
        )
        raw = _read(data_dir / "meta/games.csv")
        games = (
            raw.filter((pl.col("title") == "lol") & (pl.col("session_valid") == "True"))
            .join(series.select("series", "event", "stage"), left_on="series_id", right_on="series")
            .select(
                game="game_id",
                series="series_id",
                game_number=pl.col("game_number").cast(pl.Int32),
                event="event",
                league=pl.col("event").map_elements(league_of, return_dtype=pl.String),
                split="event",
                season=pl.col("event").map_elements(season_of, return_dtype=pl.Int32),
                stage="stage",
                patch="patch",
                started_at=pl.col("started_at").str.to_datetime(time_zone="UTC"),
                blue=pl.when(pl.col("team1_side") == "blue").then("team1_id").otherwise("team2_id"),
                red=pl.when(pl.col("team1_side") == "blue").then("team2_id").otherwise("team1_id"),
                winner="winner_team_id",
            )
            .sort("started_at", "game_number")
        )
        rosters = (
            _read(data_dir / "meta/rosters.csv")
            .filter(pl.col("title") == "lol")
            .join(games.select("game"), left_on="game_id", right_on="game", how="semi")
            .select(
                game="game_id",
                team="team_id",
                player="player_id",
                name=pl.col("player_name").str.strip_chars(),
                champion="character_name",
            )
        )
        teams = (
            _read(data_dir / "meta/teams.csv")
            .filter(pl.col("title") == "lol")
            .select(team="team_id", name=pl.col("name").str.strip_chars())
        )
        return cls(games=games, rosters=rosters, series=series, teams=teams)
