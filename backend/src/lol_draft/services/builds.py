# What each player built, when they levelled and how often they used the ultimate, per player-game.

from functools import cache
from typing import TYPE_CHECKING, Any

from lol_draft.core.ultimates import NO_ULTIMATE_COUNT
from lol_draft.dao.build_reads import builds as reads
from lol_draft.dao.build_reads.units import detail_player_rows
from lol_draft.dao.run_cache import per_run

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from lol_draft.dao.build_reads.builds import PlayerGame, Purchase

type Row = dict[str, Any]
type Item = tuple[str, int]  # name, Data Dragon id

LEVELS = (6, 11, 16)


def _items(bought: list[Purchase], kind: str) -> tuple[int | None, list[Item]]:
    mine = [(t, (item, int(icon))) for t, item, icon, k in bought if k == kind]
    # an item sold and bought again is one item
    return (mine[0][0] if mine else None), list(dict.fromkeys(item for _, item in mine))


# the player rows of the games with in-game detail, by game and player
@per_run
@cache
def build_rows(conn: Connection, window: str) -> dict[PlayerGame, Row]:
    bought = reads.purchases(conn, window)
    runes = reads.runes_seen(conn, window)
    used = reads.ultimates_used(conn, window)
    levels = reads.level_clocks(conn, window, LEVELS)
    out = {}
    for r in detail_player_rows(conn, window):
        key = (r["game"], r["player"])
        if r["placeholder"] or r["champion"] is None:
            continue
        clock, items = _items(bought.get(key, []), "finished")
        counted = r["champion"] not in NO_ULTIMATE_COUNT
        reached = dict(levels.get(key, []))
        out[key] = r | {
            "first_item": clock,
            "items": items,
            "boots": _items(bought.get(key, []), "boots")[1],
            "runes": {rune for (rune,) in runes.get(key, [])},
            "ultimates": len(used.get(key, [])) if counted else None,
            **{f"level_{n}": reached.get(n) for n in LEVELS},
        }
    return out


# The league beside the team's builds: the same leagues' games it did not play. As `league_rows`,
# which needs the two teams of a game; `red` of a player row is only the player's side.
@per_run
@cache
def league_builds(conn: Connection, window: str, team: str) -> list[Row]:
    rows = list(build_rows(conn, window).values())
    mine = [r for r in rows if r["team"] == team]
    leagues, played = {r["league"] for r in mine}, {r["game"] for r in mine}
    return [r for r in rows if r["league"] in leagues and r["game"] not in played]
