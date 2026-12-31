import json
import re
from collections import defaultdict
from typing import TYPE_CHECKING, Any

from grid_loader.read.names import league_of, season_of, slug
from grid_loader.rows.tables import (
    ItemRow,
    LeagueRow,
    PatchRow,
    PlayerRow,
    TeamRow,
    TournamentRow,
)
from grid_loader.settings import DATA

if TYPE_CHECKING:
    from collections.abc import Iterable

    from grid_loader.read.items import Catalog
    from grid_loader.read.models import Game
    from grid_loader.rows.identity import SeenTeam
    from grid_loader.rows.matches import Match

SEASON_NAMES_SINCE, SEASON_OFFSET = 15, 10


def profiles(name: str) -> dict[str, Any]:
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


def leagues() -> dict[str, dict[str, Any]]:
    return profiles("leagues")["leagues"]


def team_rows(teams: dict[str, SeenTeam], ids: dict[str, int]) -> list[TeamRow]:
    known = profiles("teams")["teams"]
    names: dict[int, str] = {}
    tracked = {ids[t.grid_id] for t in teams.values() if t.is_tracked}
    for team in sorted(teams.values(), key=lambda t: t.grid_id):
        names.setdefault(ids[team.grid_id], team.name)
    rows = []
    for number, address, name in _addresses(names, "team"):
        profile = known.get(slug(name), {})
        rows.append(
            TeamRow(
                id=number,
                slug=address,
                name=name,
                short_name=profile.get("tag") or name[:4].upper(),
                country_code=profile.get("country"),
                region=profile.get("region"),
                main_colour=profile.get("colour"),
                is_tracked=number in tracked,
            )
        )
    return rows


def player_rows(games: list[Game], ids: dict[str, int]) -> list[PlayerRow]:
    known = profiles("players")["players"]
    names = {
        ids[player.grid_id]: player.name
        for game in sorted(games, key=lambda g: g.started_at)
        for player in game.players
        if player.name
    }
    rows = []
    for number, address, name in _addresses(names, "player"):
        profile = known.get(name.lower(), {})
        country, region = profile.get("country"), profile.get("region")
        rows.append(PlayerRow(number, address, name, country, region))
    return rows


def league_rows(ids: dict[str, int], used: set[str]) -> list[LeagueRow]:
    known = leagues()
    return [
        LeagueRow(
            id=ids[name],
            slug=slug(name),
            name=name,
            region=known.get(name, {}).get("region"),
            is_international=known.get(name, {}).get("is_international", False),
        )
        for name in sorted(used)
    ]


def tournament_rows(
    matches: Iterable[Match], ids: dict[str, int], league_ids: dict[str, int]
) -> list[TournamentRow]:
    known = leagues()
    started: dict[str, int] = {}
    for match in matches:
        year = match.started_at.year
        started[match.event] = min(started.get(match.event, year), year)
    rows = []
    for event, year in started.items():
        league = league_of(event)
        name = re.sub(r"\s*\b20\d\d\b", "", event.split(" - ", 1)[-1]).strip() or league
        rows.append(
            TournamentRow(
                id=ids[event],
                league_id=league_ids[league],
                slug=slug(event),
                name=name,
                year=season_of(event) or year,
                tier=known.get(league, {}).get("tier"),
                tier_type="qualifier" if "Promotion" in name else "main",
            )
        )
    return rows


def patch_rows(games: list[Game]) -> list[PatchRow]:
    rows = []
    for version in sorted({g.patch for g in games if g.patch}):
        major, minor = map(int, version.split("."))
        shown = major + SEASON_OFFSET if major >= SEASON_NAMES_SINCE else major
        rows.append(PatchRow(patch_id(version), major, minor, f"{shown}.{minor}", version))
    return rows


def patch_id(version: str) -> int:
    major, minor = map(int, version.split("."))
    return major * 100 + minor


def item_rows(used: Iterable[tuple[Game, frozenset[str]]], items: Catalog) -> list[ItemRow]:
    names = {
        items[name].id: items[name]
        for _, held in sorted(used, key=lambda x: x[0].started_at)
        for name in sorted(held)
    }
    return [ItemRow(item.id, item.name, item.kind) for item in names.values()]


def _addresses(names: dict[int, str], kind: str) -> Iterable[tuple[int, str, str]]:
    seen: dict[str, int] = defaultdict(int)
    for number, name in sorted(names.items()):
        address = slug(name) or f"{kind}-{number}"
        seen[address] += 1
        yield number, address if seen[address] == 1 else f"{address}-{seen[address]}", name
