from collections import Counter, defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft.pools import ROLES
from lol_draft.core.numbers.evidence import Share
from lol_draft.core.numbers.order import ranked
from lol_draft.core.numbers.samples import median_of
from lol_draft.schemas.champions.items import (
    Item,
    ItemCount,
    ItemPair,
    ItemsOut,
    LaterItem,
    PlayerItems,
    RuneSeen,
)
from lol_draft.schemas.enums import Role
from lol_draft.services.champions.builds import build_rows, league_builds
from lol_draft.services.players.players import current

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.dao.store import Store
    from lol_draft.services.champions import builds

type Row = dict[str, Any]

FIRST_ITEM_BY = 720
TOP = 3
LATER = (2, 3, 4)


def first_item_clock(rows: list[Row]) -> float | None:
    clocks = [r["first_item"] for r in rows if r["first_item"] is not None]
    return median_of(clocks)


def first_item_by_12(rows: list[Row]) -> Share:
    early = sum(r["first_item"] is not None and r["first_item"] <= FIRST_ITEM_BY for r in rows)
    return Share(count=early, total=len(rows))


def item_counts(items: Iterable[builds.Item], total: int, top: int = TOP) -> list[ItemCount]:
    return [
        ItemCount(item=name, icon=icon, rate=Share(count=n, total=total))
        for (name, icon), n in ranked(Counter(items), top)
    ]


def first_of(rows: list[Row], column: str) -> list[ItemCount]:
    found = [r[column][0] for r in rows if r[column]]
    return item_counts(found, len(found))


def _first_two(rows: list[Row]) -> list[ItemPair]:
    pairs = Counter(tuple(sorted(r["items"][:2])) for r in rows if len(r["items"]) > 1)
    total = pairs.total()
    return [
        ItemPair(
            items=[Item(item=name, icon=icon) for name, icon in pair],
            rate=Share(count=n, total=total),
        )
        for pair, n in ranked(pairs, TOP)
    ]


def _later(rows: list[Row], place: int) -> list[LaterItem]:
    clocks: dict[builds.Item, list[int]] = defaultdict(list)
    for r in rows:
        if len(r["items"]) >= place:
            clocks[r["items"][place - 1]].append(r["item_clocks"][place - 1])
    total = sum(map(len, clocks.values()))
    return [
        LaterItem(
            item=name,
            icon=icon,
            rate=Share(count=n, total=total),
            place=place,
            clock_s=median_of(clocks[name, icon]),
        )
        for (name, icon), n in ranked(Counter({k: len(v) for k, v in clocks.items()}), TOP)
    ]


def _player(role: str, mine: list[Row], league: list[Row]) -> PlayerItems:
    runes = Counter(rune for r in mine for rune in r["runes"])
    return PlayerItems(
        role=Role(role),
        name=mine[-1]["name"],
        first_item_clock_s=first_item_clock(mine),
        league_first_item_clock_s=first_item_clock(league),
        first_item_games=Share(
            count=sum(r["first_item"] is not None for r in mine), total=len(mine)
        ),
        first_item_by_12=first_item_by_12(mine),
        league_first_item_by_12=first_item_by_12(league),
        first_items=first_of(mine, "items"),
        first_two=_first_two(mine),
        later=[item for place in LATER for item in _later(mine, place)],
        boots=first_of(mine, "boots"),
        runes=[
            RuneSeen(rune=rune, seen=Share(count=n, total=len(mine))) for rune, n in ranked(runes)
        ],
    )


def build(store: Store, team: str, window: str) -> ItemsOut | None:
    five = current(store, team, window)
    seats: dict[tuple[str, str], list[Row]] = defaultdict(list)
    for r in build_rows(store, window).values():
        if r["team"] == team and r["role"] and r["player"] == five.get(r["role"]):
            seats[r["role"], r["player"]].append(r)
    if not seats:
        return None
    league: dict[str, list[Row]] = defaultdict(list)
    for r in league_builds(store, window, team):
        league[r["role"]].append(r)
    found = [_player(role, mine, league[role]) for (role, _), mine in seats.items()]
    order = {role: i for i, role in enumerate(ROLES)}
    found.sort(key=lambda p: (order[p.role], -p.first_item_games.total, p.name))
    return ItemsOut(players=found)


def cut(out: ItemsOut, player: str | None, role: Role | None) -> ItemsOut:
    kept = [
        p for p in out.players if (not player or p.name == player) and (not role or p.role == role)
    ]
    return out.model_copy(update={"players": kept})
