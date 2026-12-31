from collections import defaultdict
from dataclasses import dataclass
from typing import TYPE_CHECKING

from grid_loader.read.names import slug

if TYPE_CHECKING:
    from collections.abc import Iterable
    from datetime import datetime

    from grid_loader.read.models import Game

NOBODY = "stand-in"
ACCOUNTS = {("G2 Esports", "LECTest1"): "BrokenBlade", ("Cloud9 Kia", "C9Account3"): "APA"}


@dataclass(slots=True)
class SeenTeam:
    grid_id: str
    name: str
    first: datetime
    last: datetime
    is_tracked: bool


def seen_teams(games: list[Game]) -> dict[str, SeenTeam]:
    found: dict[str, SeenTeam] = {}
    for game in games:
        at = game.started_at
        for team in game.teams:
            name = (team.name or "").replace("Eports", "Esports")
            seen = found.setdefault(
                team.grid_id, SeenTeam(team.grid_id, name, at, at, game.is_hackathon)
            )
            seen.first, seen.last = min(seen.first, at), max(seen.last, at)
            seen.is_tracked |= game.is_hackathon
    return found


def real_names(games: list[Game]) -> None:
    for game in games:
        teams = {t.grid_id: t.name for t in game.teams}
        for player in game.players:
            key = teams[player.team] or "", player.name or ""
            player.name = ACCOUNTS.get(key, player.name)


def squads(teams: dict[str, SeenTeam]) -> dict[str, str]:
    last_days: dict[str, list[datetime]] = defaultdict(list)
    found = {}
    for team in sorted(teams.values(), key=lambda t: (t.first, t.grid_id)):
        club = slug(team.name) or team.name
        until = last_days[club]
        squad = next((i for i, last in enumerate(until) if last < team.first), len(until))
        until[squad : squad + 1] = [team.last]
        found[team.grid_id] = f"{club} {squad}" if squad else club
    return found


def same_players(games: list[Game]) -> dict[str, str]:
    called: dict[tuple[str, str], set[str]] = defaultdict(set)
    played: dict[str, set[str]] = defaultdict(set)
    for game in games:
        for player in game.players:
            played[player.grid_id].add(game.grid_id)
            name = (player.name or "").lower()
            if name and name != NOBODY:
                called[player.team, name].add(player.grid_id)
    pairs = {(a, b) for ids in called.values() for a in ids for b in ids if a < b}
    first = {player: player for player in played}
    for a, b in sorted(pairs):
        if played[a].isdisjoint(played[b]):
            first[b] = first[a]
    return first


def left_alone(grid_ids: Iterable[str], known: dict[str, int]) -> dict[str, str]:
    return {x: f"#{known[x]}" if x in known else f"+{x}" for x in grid_ids}
