"""Reads the matches of one night with the app's own reader. What it learns from older matches comes from the database."""

from config import BUILD, OPEN_ACCESS, TITLE
from lol_draft.dao import build_store
from lol_draft.ingest.build import _complete
from lol_draft.ingest.open_access import OpenRows, OpenStates, RolePrior, _fill_patches
from lol_draft.ingest.players import join_players
from pg import patches, psql


def read_new() -> None:
    found = OpenStates(OPEN_ACCESS / TITLE).games()
    # GRID does not say who plays which role: the champion and the player's other games tell
    prior = RolePrior()
    split = lambda sql: (x.rsplit("|", 2) for x in psql(sql).splitlines())
    for champion, role, n in split(
        "select c.name, role, count(*) from player_games pg join champions c on c.id = champion_id where role is not null group by 1, 2"
    ):
        prior.champion[champion][role] += int(n)
    for player, role, n in split(
        "select i.grid_id, role, count(*) from player_games pg join data_loading.grid_ids i on i.kind = 'player' and i.id = player_id where role is not null group by 1, 2"
    ):
        prior.player[player][role] += int(n)
    for p in OpenRows(prior).build(found)["players"]:
        if p["role"] is not None:
            prior.add(p["player"], p["champion"], p["role"])
    tables = OpenRows(prior).build(found)
    if any(g["patch"] is None for g in tables["games"]):
        _fill_patches(tables["games"], [{"started_at": t, "patch": p} for t, p in patches()])
    tables["names"] = list({n["team"]: n for n in tables["names"]}.values())
    join_players(tables, tables["names"])
    build_store.write(_complete(tables), BUILD)
