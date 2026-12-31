from typing import TYPE_CHECKING, Any

from lol_draft.core.draft.ultimates import NO_ULTIMATE_COUNT
from lol_draft.dao.reads import builds as reads
from lol_draft.dao.reads.seats import detail_player_rows
from lol_draft.dao.store import kept

if TYPE_CHECKING:
    from lol_draft.dao.reads.builds import PlayerGame, Purchase
    from lol_draft.dao.store import Store

type Row = dict[str, Any]
type Item = tuple[str, int]

LEVELS = (6, 11, 16)


def _items(bought: list[Purchase], kind: str) -> dict[Item, int]:
    clocks: dict[Item, int] = {}
    for t, item, icon, k in bought:
        if k == kind:
            clocks.setdefault((item, int(icon)), t)
    return clocks


@kept
def build_rows(store: Store, window: str) -> dict[PlayerGame, Row]:
    bought = reads.purchases(store)
    runes = reads.runes_seen(store)
    used = reads.ultimates_used(store)
    levels = reads.level_clocks(store, LEVELS)
    out = {}
    for r in detail_player_rows(store, window):
        key = (r["game"], r["player"])
        items = _items(bought.get(key, []), "finished")
        counted = r["champion"] not in NO_ULTIMATE_COUNT
        reached = dict(levels.get(key, []))
        out[key] = r | {
            "first_item": next(iter(items.values()), None),
            "items": list(items),
            "item_clocks": list(items.values()),
            "boots": list(_items(bought.get(key, []), "boots")),
            "runes": {rune for (rune,) in runes.get(key, [])},
            "ultimates": len(used.get(key, [])) if counted else None,
            **{f"level_{n}": reached.get(n) for n in LEVELS},
        }
    return out


@kept
def league_builds(store: Store, window: str, team: str) -> list[Row]:
    rows = list(build_rows(store, window).values())
    mine = [r for r in rows if r["team"] == team]
    leagues, played = {r["league"] for r in mine}, {r["game"] for r in mine}
    return [r for r in rows if r["league"] in leagues and r["game"] not in played]
