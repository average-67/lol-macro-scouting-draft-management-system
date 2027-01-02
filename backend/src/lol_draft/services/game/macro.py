from typing import TYPE_CHECKING, Any

from lol_draft.core.numbers.evidence import Share
from lol_draft.core.numbers.samples import median_of
from lol_draft.dao.reads import macro as reads
from lol_draft.schemas.common import Compared
from lol_draft.schemas.enums import Lane
from lol_draft.schemas.game.jungle import EarlyJungle, LaneKills
from lol_draft.schemas.game.objectives import Barons, DragonSoul, FirstBlood

if TYPE_CHECKING:
    from collections.abc import Callable

    from lol_draft.dao.reads.objectives import TeamGame
    from lol_draft.dao.store import Store

type Row = dict[str, Any]

SOUL = 4
MIN_BARONS = 2


def _key(r: Row) -> TeamGame:
    return r["game"], r["team"]


def compared(mine: list[Row], league: list[Row], share: Callable[[list[Row]], Share]) -> Compared:
    return Compared(team=share(mine), league=share(league))


def _games(mine: list[Row], league: list[Row], happened: Callable[[Row], bool | None]) -> Compared:
    def share(rows: list[Row]) -> Share:
        known = [found for r in rows if (found := happened(r)) is not None]
        return Share(count=sum(known), total=len(known))

    return compared(mine, league, share)


def _won(rows: list[Row]) -> Share:
    return Share(count=sum(r["win"] for r in rows), total=len(rows))


def first_blood(mine: list[Row], league: list[Row]) -> FirstBlood:
    took = [r for r in mine if r["first_blood"]]
    return FirstBlood(
        took=_games(mine, league, lambda r: r["first_blood"]),
        clock_s=median_of([r["first_blood_at"] for r in took if r["first_blood_at"] is not None]),
        won=_won(took),
    )


def dragon_soul(store: Store, mine: list[Row], league: list[Row]) -> DragonSoul:
    dragons = reads.soul_dragons(store)

    def reached(r: Row) -> bool:
        return dragons.get(_key(r), 0) >= SOUL

    return DragonSoul(
        reached=_games(mine, league, reached), won=_won([r for r in mine if reached(r)])
    )


def baron_use(store: Store, mine: list[Row], league: list[Row]) -> Barons:
    found = reads.barons(store)

    def taken(rows: list[Row]) -> list[Row]:
        return [found[_key(r)] for r in rows if _key(r) in found]

    def per_baron(rows: list[Row], column: str) -> float | None:
        known = [b for b in taken(rows) if b[column] is not None]
        barons = sum(b["barons"] for b in known)
        return round(sum(b[column] for b in known) / barons, 2) if barons >= MIN_BARONS else None

    return Barons(
        games=_games(mine, league, lambda r: _key(r) in found),
        barons=sum(b["barons"] for b in taken(mine)),
        buildings_per_baron=per_baron(mine, "buildings"),
        league_buildings_per_baron=per_baron(league, "buildings"),
        gold_per_baron=per_baron(mine, "gold"),
        league_gold_per_baron=per_baron(league, "gold"),
    )


def late_grouping(store: Store, mine: list[Row], league: list[Row]) -> Compared:
    found = reads.tactics(store)

    def share(rows: list[Row]) -> Share:
        known = [found[_key(r)] for r in rows if _key(r) in found]
        return Share(
            count=sum(t["late_together"] for t in known),
            total=sum(t["late_moments"] for t in known),
        )

    return compared(mine, league, share)


def _scuttles(store: Store, mine: list[Row], league: list[Row]) -> Compared:
    taken = reads.early_scuttles(store)

    def share(rows: list[Row]) -> Share:
        own = sum(taken.get(_key(r), 0) for r in rows)
        both = sum(taken.get((r["game"], t), 0) for r in rows for t in (r["blue"], r["red"]))
        return Share(count=own, total=both)

    return compared(mine, league, share)


def _jungler_kills(store: Store, mine: list[Row], league: list[Row]) -> list[LaneKills]:
    found = reads.jungler_kills(store)

    def share(rows: list[Row], lane: Lane | None) -> Share:
        kills = [found.get(_key(r), {}) for r in rows]
        return Share(
            count=sum(k.get(lane, 0) for k in kills),
            total=sum(sum(k.values()) for k in kills),
        )

    return [
        LaneKills(lane=lane, kills=compared(mine, league, lambda rows, at=lane: share(rows, at)))
        for lane in (*Lane, None)
    ]


def early_jungle(store: Store, mine: list[Row], league: list[Row]) -> EarlyJungle:
    tactics = reads.tactics(store)

    def known(column: str) -> Compared:
        return _games(mine, league, lambda r: tactics.get(_key(r), {}).get(column))

    return EarlyJungle(
        games=len(mine),
        invaded=known("invaded"),
        lane_swapped=known("lane_swap"),
        scuttles=_scuttles(store, mine, league),
        jungler_kills=_jungler_kills(store, mine, league),
    )
