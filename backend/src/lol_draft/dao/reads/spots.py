from collections import Counter, defaultdict
from typing import TYPE_CHECKING, NamedTuple

from sqlalchemy import Integer, case, cast, func, select, true, tuple_

from lol_draft.core.maps import BASE, EDGE, PHASES, SHOWN_GRID, TESTED_GRIDS, in_ward_gap
from lol_draft.core.windows import ALL
from lol_draft.dao import tables as t
from lol_draft.dao.reads.seats import detail_team_rows
from lol_draft.schemas.enums import MapKind, MapPhase, Side

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement

    from lol_draft.dao.store import Store

type SpotCounts = dict[tuple[MapPhase, int, int], int]

LAYERS = {
    MapKind.wards: "ward",
    MapKind.kills: "kill",
    MapKind.deaths: "death",
    MapKind.jungler: "jungler",
    MapKind.jungler_kills: "jungler_kill",
}
AWAY = (MapKind.wards, MapKind.jungler)
BY_CELL, BY_MINUTE, BY_PHASE = 0b0001, 0b1110, 0b0111


class TeamSpots(NamedTuple):
    counts: SpotCounts
    per_minute: list[tuple[int, int, int]]
    per_phase: list[tuple[str, int]]


def cell_index(x: ColumnElement[float], y: ColumnElement[float], grid: int) -> ColumnElement[int]:
    column, row = (func.floor(func.least(func.greatest(v, 0.0), EDGE) * grid) for v in (x, y))
    return cast(row * grid + column, Integer)


def _phase(at: ColumnElement[int]) -> ColumnElement[str]:
    ends = [(at < end, phase.value) for phase, (_, end) in PHASES.items() if end is not None]
    return case(*ends, else_=MapPhase.late.value)


def _wanted(kind: MapKind) -> list[ColumnElement[bool]]:
    c = t.spots.c
    outside_base = c.view_x + c.view_y > BASE if kind in AWAY else true()
    return [c.kind == LAYERS[kind], outside_base]


def _games(
    store: Store, window: str, kind: MapKind, team: str | None, leagues: list[str] | None
) -> list[int]:
    return sorted(
        {
            r["game"]
            for r in detail_team_rows(store, window)
            if (team is None or r["team"] == team)
            and (leagues is None or r["league"] in leagues)
            and not (kind == MapKind.wards and in_ward_gap(r["started_at"]))
        }
    )


def _side() -> ColumnElement[int]:
    return case((t.spots.c.side == Side.red, 1), else_=0).label("on_side")


def league_spots(store: Store, window: str, kind: MapKind, leagues: list[str]) -> SpotCounts:
    c = t.spots.c
    keys = (_phase(c.t).label("phase"), cell_index(c.x, c.y, SHOWN_GRID).label("cell"), _side())
    found = _games(store, window, kind, None, leagues)
    query = (
        select(*keys, func.count())
        .where(*_wanted(kind), c.game == func.any(found))
        .group_by(*keys)
        .order_by(*keys)
    )
    return {(MapPhase(phase), cell, side): n for phase, cell, side, n in store.rows(query)}


def game_spots(store: Store, kind: MapKind) -> dict[tuple[int, str], Counter[tuple[int, int]]]:
    c = t.spots.c
    keys = (c.game, c.team, cell_index(c.x, c.y, TESTED_GRIDS[kind]).label("cell"), _side())
    found = sorted({r["game"] for r in detail_team_rows(store, ALL)})
    query = (
        select(*keys, func.count())
        .where(*_wanted(kind), c.game == func.any(found))
        .group_by(*keys)
        .order_by(*keys)
    )
    out: dict[tuple[int, str], Counter[tuple[int, int]]] = defaultdict(Counter)
    for game, team, cell, side, n in store.rows(query):
        out[game, team][cell, side] = n
    return out


def team_spots(store: Store, window: str, kind: MapKind, team: str) -> TeamSpots:
    c = t.spots.c
    phase = _phase(c.t).label("phase")
    cell = cell_index(c.x, c.y, SHOWN_GRID).label("cell")
    side = _side()
    minute = (c.t // 60).label("minute")
    placed = (
        select(c.game, phase, cell, side, minute)
        .where(
            *_wanted(kind),
            c.team == team,
            c.game == func.any(_games(store, window, kind, team, None)),
        )
        .subquery()
    )
    p = placed.c
    query = (
        select(
            p.phase,
            p.cell,
            p.on_side,
            p.minute,
            func.count(),
            func.count(p.game.distinct()),
            func.grouping(p.phase, p.cell, p.on_side, p.minute),
        )
        .group_by(func.grouping_sets(tuple_(p.phase, p.cell, p.on_side), p.minute, p.phase))
        .order_by(p.phase, p.cell, p.on_side, p.minute)
    )
    out = TeamSpots({}, [], [])
    for phase_, cell_, side_, minute_, spots, played, left_out in store.rows(query):
        if left_out == BY_CELL:
            out.counts[MapPhase(phase_), cell_, side_] = spots
        elif left_out == BY_MINUTE:
            out.per_minute.append((minute_, spots, played))
        elif left_out == BY_PHASE:
            out.per_phase.append((phase_, played))
    return out
