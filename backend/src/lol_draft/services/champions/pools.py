from collections import defaultdict
from itertools import groupby
from operator import itemgetter
from typing import TYPE_CHECKING

from lol_draft.core.draft.pools import Pool
from lol_draft.core.windows import ALL
from lol_draft.dao.reads.seats import player_rows
from lol_draft.dao.store import kept
from lol_draft.services.matches.rows import TeamGame, team_games

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

BANNED = "banned"
OPEN = "open"


@kept
def lineup_pools(store: Store) -> dict[tuple[int, str], set[str]]:
    pools: dict[str, Pool] = defaultdict(Pool)
    out: dict[tuple[int, str], set[str]] = {}
    for game, group in groupby(player_rows(store, ALL), key=itemgetter("game")):
        for r in group:
            pool = pools[r["player"]]
            out.setdefault((game, r["team"]), set()).update(pool.comfort())
            pool.add(r["champion"])
    return out


def bans_of(r: TeamGame) -> set[str]:
    return {c for (kind, _), cs in r.own.items() if kind == "ban" for c in cs}


@kept
def ban_states(store: Store) -> dict[tuple[int, str], dict[str, str]]:
    rows = team_games(store, ALL)
    by_game = {(r.game, r.team): r for r in rows}
    pools = lineup_pools(store)
    out: dict[tuple[int, str], dict[str, str]] = {}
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


@kept
def proven_bans(store: Store) -> dict[tuple[int, str], tuple[int, int]]:
    pools = lineup_pools(store)
    return {
        (r.game, r.team): (
            len(bans & pools.get((r.game, r.opponent), set())),
            len(bans),
        )
        for r in team_games(store, ALL)
        if (bans := bans_of(r))
    }
