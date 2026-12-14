from collections import defaultdict
from functools import cache
from itertools import groupby
from typing import TYPE_CHECKING

from lol_draft.core.draft import decayed_pool
from lol_draft.core.windows import ALL
from lol_draft.dao.build_reads import player_rows
from lol_draft.dao.run_cache import per_run
from lol_draft.services.rows import TeamGame, team_games

if TYPE_CHECKING:
    from sqlalchemy import Connection

PROVEN = "proven"
BANNED = "banned"
OPEN = "open"


# the champions in the decayed pool of a team's lineup in each game, from the games before it
@per_run
@cache
def lineup_pools(conn: Connection) -> dict[tuple[str, str], set[str]]:
    history: dict[str, list[str]] = defaultdict(list)
    out: dict[tuple[str, str], set[str]] = {}
    for game, group in groupby(player_rows(conn, ALL), key=lambda r: r["game"]):
        rows = list(group)
        for team in {r["team"] for r in rows}:
            pool: set[str] = set()
            for r in rows:
                if r["team"] == team:
                    pool |= decayed_pool(history[r["player"]])
            out[game, team] = pool
        for r in rows:
            if r["champion"]:
                history[r["player"]].append(r["champion"])
    return out


def bans_of(r: TeamGame) -> set[str]:
    return {c for (kind, _), cs in r.own.items() if kind == "ban" for c in cs}


# for each team-game and champion of the team's pool: banned by the opponent, or open (banned by
# nobody and not locked by an earlier game of the series); the rest (the team's own ban, a locked
# champion) says nothing about a ban
@per_run
@cache
def ban_states(conn: Connection) -> dict[tuple[str, str], dict[str, str]]:
    rows = team_games(conn, ALL)
    by_game = {(r.game, r.team): r for r in rows}
    pools = lineup_pools(conn)
    out: dict[tuple[str, str], dict[str, str]] = {}
    for r in rows:
        theirs = by_game.get((r.game, r.opponent))
        against = bans_of(theirs) if theirs else set()
        mine = bans_of(r)
        states = {}
        for c in pools.get((r.game, r.team), set()):
            if c in against:
                states[c] = BANNED
            elif c not in mine and c not in r.locked:
                states[c] = OPEN
        out[r.game, r.team] = states
    return out


# bans of a team-game on champions in the opponent's pool: (those, all bans)
@per_run
@cache
def proven_bans(conn: Connection) -> dict[tuple[str, str], tuple[int, int]]:
    pools = lineup_pools(conn)
    return {
        (r.game, r.team): (
            len(bans & pools.get((r.game, r.opponent), set())),
            len(bans),
        )
        for r in team_games(conn, ALL)
        if (bans := bans_of(r))
    }
