# Only aggregates may ship: counts over a team's games, never a game.

import re
from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.counters import GOAL_GAMES, GOALS
from lol_draft.core.game import INTERNATIONAL
from lol_draft.core.windows import ALL, slug
from lol_draft.dao.build_reads.kept import (
    active_team_names,
    champion_names,
    champion_presence,
    team_names,
    team_seasons,
)
from lol_draft.dao.build_reads.units import detail_team_rows
from lol_draft.schemas.catalog import ChampionEntry, TeamRow

if TYPE_CHECKING:
    from sqlalchemy import Connection, Row

# Data Dragon keys that are not the name with spaces and punctuation removed
ICON_KEYS = {
    "Bel'Veth": "Belveth",
    "Cho'Gath": "Chogath",
    "Kai'Sa": "Kaisa",
    "Kha'Zix": "Khazix",
    "LeBlanc": "Leblanc",
    "Nunu & Willump": "Nunu",
    "Renata Glasc": "Renata",
    "Vel'Koz": "Velkoz",
    "Wukong": "MonkeyKing",
}


def icon_key(name: str) -> str:
    return ICON_KEYS.get(name, re.sub(r"[^A-Za-z0-9]", "", name))


# a name of digits only ("100") would make a key that reads like a GRID id: the leak scan stops it
def _key(name: str) -> str:
    made = slug(name)
    return f"team-{made}" if made.isdigit() else made


# slug -> team, unique by ID order: a second "Example" is "example-2"
def team_ids(conn: Connection) -> dict[str, str]:
    out: dict[str, str] = {}
    for team, name in sorted(active_team_names(conn).items()):
        base = key = _key(name)
        number = 1
        while key in out:
            number += 1
            key = f"{base}-{number}"
        out[key] = team
    return out


CUPS = frozenset(
    {
        *INTERNATIONAL,
        "LTA Cross-Conference",
        "EMEA Masters",
        "KeSPA Cup",
        "KeSPA Cup 2025",
        "DCGI",
        "LCP P&R",
    }
)


# A team's league is its latest home league; cups between leagues count only when it has none.
def home_league(leagues: list[str]) -> str:
    return next((x for x in leagues if x not in CUPS), leagues[0] if leagues else "")


# (series won, series played): a series is won with more games won than lost
def _series(rows: list[Row]) -> tuple[int, int]:
    lead: dict[str, int] = defaultdict(int)
    for r in rows:
        lead[r.series] += 1 if r.win else -1
    return sum(v > 0 for v in lead.values()), len(lead)


def team_entries(conn: Connection, ids: dict[str, str]) -> list[TeamRow]:
    shown = team_names(conn)
    played: dict[str, list[Row]] = defaultdict(list)
    for r in team_seasons(conn, list(ids.values())):
        played[r.team].append(r)
    out = []
    for key, team in ids.items():
        season = played[team][-1].season
        now = [r.event for r in played[team] if r.season == season]
        won, series = _series(played[team])
        out.append(
            TeamRow(
                slug=key,
                name=shown[team],
                season=season,
                events=list(dict.fromkeys(now)),
                played=len(now),
                competition=home_league([r.league for r in reversed(played[team]) if r.league]),
                all_games=len(played[team]),
                series=series,
                series_won=won,
            )
        )
    return sorted(out, key=lambda e: e.name.lower())


# the early goals a team took first in its latest games: herald, grubs and dragon
def goal_rows(conn: Connection, slugs: dict[str, str]) -> list[dict[str, str | int]]:
    games: dict[str, list[dict]] = defaultdict(list)
    for r in detail_team_rows(conn, ALL):
        games[r["team"]].append(r)
    return [
        {"team": key, "goal": goal, "x": sum(bool(r[column]) for r in recent), "n": len(recent)}
        for team, key in slugs.items()
        if (recent := games[team][-GOAL_GAMES:])
        for goal, column in GOALS.items()
    ]


def champions(conn: Connection) -> list[ChampionEntry]:
    return [ChampionEntry(name=n, icon=icon_key(n)) for n in champion_names(conn)]


def presence(conn: Connection) -> list[dict[str, str | int]]:
    return champion_presence(conn)
