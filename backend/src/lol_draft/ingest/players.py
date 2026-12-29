from typing import Any

type Row = dict[str, Any]
type Tables = dict[str, list[Row]]

ID_COLUMNS = ("player", "killer", "victim")
# who played under an account name, by team: the other games of that day, and Liquipedia
REAL = {
    ("G2 Esports", "LECTest1"): "BrokenBlade",
    ("Cloud9", "C9Account3"): "APA",
}


# the account names become the player who used them, in every table; `names` holds the teams' names
def join_players(tables: Tables, names: list[Row]) -> None:
    team = {r["team"]: r["name"] for r in names}
    ids = {(team.get(r["team"]), r["name"]): r["player"] for r in tables["players"]}
    alias = {
        ids[club, account]: ids[club, real]
        for (club, account), real in REAL.items()
        if (club, account) in ids and (club, real) in ids
    }
    for r in tables["players"]:
        if real := REAL.get((team.get(r["team"]), r["name"])):
            r["name"], r["placeholder"] = real, False
    for rows in tables.values():
        columns = [c for c in ID_COLUMNS if rows and c in rows[0]]
        for r in rows if columns else ():
            for c in columns:
                r[c] = alias.get(r[c], r[c])
            if r.get("assists"):
                r["assists"] = [alias.get(p, p) for p in r["assists"]]
