from typing import TYPE_CHECKING

from sqlalchemy import select

from lol_draft.core.maps import MIN_MINUTES
from lol_draft.core.windows import ALL
from lol_draft.dao import tables as t
from lol_draft.dao.reads.games import games_by_id, in_window
from lol_draft.dao.store import kept

if TYPE_CHECKING:
    from lol_draft.dao.reads.games import Row
    from lol_draft.dao.store import Store

GAME_COLUMNS = ("series", "league", "event", "season", "blue", "red")


@kept
def team_rows(store: Store, window: str) -> list[Row]:
    if window != ALL:
        return in_window(store, window, team_rows(store, ALL))
    c = t.team_games.c
    query = (
        select(t.team_games)
        .where(store.in_scope(t.team_games), c.minutes >= MIN_MINUTES)
        .order_by(c.started_at, c.game, c.team)
    )
    known = games_by_id(store)
    return [r | {k: known[r["game"]][k] for k in GAME_COLUMNS} for r in store.dicts(query)]


@kept
def detail_team_rows(store: Store, window: str) -> list[Row]:
    return [r for r in team_rows(store, window) if r["detail"]]


@kept
def player_rows(store: Store, window: str) -> list[Row]:
    if window != ALL:
        return in_window(store, window, player_rows(store, ALL))
    c = t.player_games.c
    query = (
        select(t.player_games)
        .where(store.in_scope(t.player_games))
        .order_by(c.started_at, c.game, c.team, c.player)
    )
    known = games_by_id(store)
    out = []
    for r in store.dicts(query):
        game = known[r["game"]]
        extra = {k: game[k] for k in (*GAME_COLUMNS, "game_number", "minutes")}
        out.append(r | extra | {"red": game["red"] == r["team"]})
    return out


@kept
def detail_player_rows(store: Store, window: str) -> list[Row]:
    return [r for r in player_rows(store, window) if r["detail"]]
