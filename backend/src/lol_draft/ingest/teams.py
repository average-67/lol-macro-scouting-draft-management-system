import json
from typing import Any

from lol_draft.dao.profiles import DATA

type Tables = dict[str, list[dict[str, Any]]]

ID_COLUMNS = (
    "team",
    "blue",
    "red",
    "winner",
    "first_pick_team",
    "killer_team",
    "victim_team",
)


def liquipedia_names() -> dict[str, str]:
    return json.loads((DATA / "teams.json").read_text(encoding="utf-8"))["names"]


# GRID IDs whose names map to one name are one team, kept under the first ID.
def same_teams(teams: list[dict[str, Any]], names: dict[str, str]) -> dict[str, str]:
    shown = {r["team"]: names.get(r["name"], r["name"]) for r in teams if r["team"] and r["name"]}
    first: dict[str, str] = {}
    for gid, name in sorted(shown.items()):
        first.setdefault(name, gid)
    return {gid: first[name] for gid, name in shown.items() if first[name] != gid}


# Teams take their Liquipedia names (data/teams.json), and a team GRID splits over IDs is joined.
def rename(tables: Tables, names: dict[str, str]) -> None:
    alias = same_teams(tables["names"], names)
    tables["names"] = [
        {**r, "name": names.get(r["name"], r["name"])}
        for r in tables["names"]
        if r["team"] not in alias
    ]
    if not alias:
        return
    for rows in tables.values():
        ids = [c for c in ID_COLUMNS if rows and c in rows[0]]
        for r in rows:
            for c in ids:
                r[c] = alias.get(r[c], r[c])
