# Only aggregates may ship; groups under two games are dropped.

import re
from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.windows import slug
from lol_draft.dao.build_reads import (
    champion_names,
    team_names,
    team_names_by_activity,
    team_seasons,
)
from lol_draft.schemas.catalog import ChampionEntry, TeamEntry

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


# Slug collisions resolve to the most recently active team.
def team_ids(conn: Connection) -> dict[str, str]:
    return {slug(name): team for team, name in team_names_by_activity(conn)}


def team_entries(conn: Connection, ids: dict[str, str]) -> list[TeamEntry]:
    shown = team_names(conn)
    played: dict[str, list[Row]] = defaultdict(list)
    for r in team_seasons(conn, list(ids.values())):
        played[r.team].append(r)
    out = []
    for key, team in ids.items():
        season = played[team][-1].season
        now = [r.event for r in played[team] if r.season == season]
        out.append(
            TeamEntry(
                slug=key,
                name=shown[team],
                season=season,
                events=list(dict.fromkeys(now)),
                played=len(now),
            )
        )
    return sorted(out, key=lambda e: e.name.lower())


def champions(conn: Connection) -> list[ChampionEntry]:
    return [ChampionEntry(name=n, icon=icon_key(n)) for n in champion_names(conn)]
