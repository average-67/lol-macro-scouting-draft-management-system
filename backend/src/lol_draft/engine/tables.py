import re
import unicodedata
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Self

import polars as pl

NAMES = ("games", "draft", "players", "teams", "names")


def slug(name: str) -> str:
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain.lower()).strip("-")


@dataclass(frozen=True, slots=True)
class Tables:
    """The four game tables plus team names. Every game table carries `started_at`."""

    games: pl.DataFrame
    draft: pl.DataFrame
    players: pl.DataFrame
    teams: pl.DataFrame
    names: pl.DataFrame  # team, name
    # hosted bundle only: lane meetings precomputed at the end of the data (no box scores)
    lanes: pl.DataFrame | None = None

    @classmethod
    def load(cls, folder: Path) -> Self:
        return cls(**{name: pl.read_parquet(folder / f"{name}.parquet") for name in NAMES})

    def save(self, folder: Path) -> None:
        folder.mkdir(parents=True, exist_ok=True)
        for name in NAMES:
            getattr(self, name).write_parquet(folder / f"{name}.parquet")

    def before(self, as_of: datetime) -> Self:
        """Only games that started before `as_of`: the one way the engine sees the data."""
        keep = pl.col("started_at") < as_of
        return type(self)(
            games=self.games.filter(keep),
            draft=self.draft.filter(keep),
            players=self.players.filter(keep),
            teams=self.teams.filter(keep),
            names=self.names,
            lanes=self.lanes,
        )

    def end(self) -> datetime | None:
        """Start of the latest game."""
        dates = self.games["started_at"].sort().to_list() if self.games.height else []
        return dates[-1] if dates else None

    def name(self, team: str) -> str:
        found = self.names.filter(pl.col("team") == team)["name"]
        return found[0] if found.len() else team

    def team_by_slug(self, wanted: str) -> str:
        """The team ID whose name has this slug; the most recently active one if several."""
        ids = [t for t, n in self.names.iter_rows() if slug(n) == wanted]
        if not ids:
            raise KeyError(wanted)
        last = (
            self.teams.filter(pl.col("team").is_in(ids))
            .group_by("team")
            .agg(pl.col("started_at").max())
            .sort("started_at")
        )
        return last["team"][-1] if last.height else ids[0]
