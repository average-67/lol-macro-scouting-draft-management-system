import csv
import re
from dataclasses import dataclass
from datetime import datetime
from typing import TYPE_CHECKING, Any, Self

if TYPE_CHECKING:
    from pathlib import Path

type Row = dict[str, Any]


def league_of(event: str) -> str:
    return event.split(" - ", 1)[0].strip()


def season_of(event: str) -> int | None:
    found = re.findall(r"\b(20\d\d)\b", event)
    return int(found[-1]) if found else None


# every cell a string, an empty cell None
def _read(path: Path) -> list[dict[str, str | None]]:
    with path.open(newline="", encoding="utf-8") as f:
        return [{k: v or None for k, v in row.items()} for row in csv.DictReader(f)]


def _strip(value: str | None) -> str | None:
    return None if value is None else value.strip()


def _game(g: dict[str, str | None], series: dict[str, str | None]) -> Row:
    event = series["event"]
    blue = g["team1_side"] == "blue"
    return {
        "game": g["game_id"],
        "series": g["series_id"],
        "game_number": None if g["game_number"] is None else int(g["game_number"]),
        "event": event,
        "league": None if event is None else league_of(event),
        "split": event,
        "season": None if event is None else season_of(event),
        "stage": series["stage"],
        "patch": g["patch"],
        "started_at": None if g["started_at"] is None else datetime.fromisoformat(g["started_at"]),
        "blue": g["team1_id"] if blue else g["team2_id"],
        "red": g["team2_id"] if blue else g["team1_id"],
        "winner": g["winner_team_id"],
    }


@dataclass(frozen=True, slots=True)
class Meta:
    games: list[Row]  # valid LoL games, by start
    rosters: list[Row]
    series: list[Row]
    teams: list[Row]

    @classmethod
    def load(cls, data_dir: Path) -> Self:
        series = [
            {"series": s["series_id"], "event": s["event"], "stage": s["stage"], "file": s["file"]}
            for s in _read(data_dir / "lol/series.csv")
        ]
        by_id = {s["series"]: s for s in series}
        games = [
            _game(g, by_id[g["series_id"]])
            for g in _read(data_dir / "meta/games.csv")
            if g["title"] == "lol" and g["session_valid"] == "True" and g["series_id"] in by_id
        ]
        games.sort(key=lambda g: (g["started_at"], g["game_number"]))
        valid = {g["game"] for g in games}
        rosters = [
            {
                "game": r["game_id"],
                "team": r["team_id"],
                "player": r["player_id"],
                "name": _strip(r["player_name"]),
                "champion": r["character_name"],
            }
            for r in _read(data_dir / "meta/rosters.csv")
            if r["title"] == "lol" and r["game_id"] in valid
        ]
        teams = [
            {"team": t["team_id"], "name": _strip(t["name"])}
            for t in _read(data_dir / "meta/teams.csv")
            if t["title"] == "lol"
        ]
        return cls(games=games, rosters=rosters, series=series, teams=teams)
