from collections import defaultdict
from typing import TYPE_CHECKING

from sqlalchemy import and_, func, select

from lol_draft.core.maps import VISION_KINDS
from lol_draft.dao import tables as t
from lol_draft.dao.store import kept

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

type TeamGame = tuple[int, str]
type Take = tuple[str, int]
type Ward = tuple[int, float, float]
type Fall = tuple[int, str | None, str | None]

CLOCKED = ("herald", "dragon", "grubs")
FIRST_CLEARS = ("scuttle", "grubs")


@kept
def first_take_clocks(store: Store) -> dict[tuple[int, str, str], int]:
    c = t.takes.c
    query = (
        select(c.game, c.team, c.kind, func.min(c.t))
        .where(c.kind.in_(CLOCKED))
        .group_by(c.game, c.team, c.kind)
    )
    return {(game, team, kind): at for game, team, kind, at in store.rows(query)}


@kept
def jungle_first_clears(store: Store) -> dict[TeamGame, tuple[str, int]]:
    c, seats = t.takes.c, t.player_games.c
    first = (
        select(c.game, c.team, func.min(c.t).label("t"))
        .where(c.kind.in_(FIRST_CLEARS))
        .group_by(c.game, c.team)
        .subquery()
    )
    jungler = and_(seats.game == first.c.game, seats.team == first.c.team, seats.role == "jungle")
    query = select(first.c.game, first.c.team, seats.champion, first.c.t).join(
        t.player_games, jungler
    )
    return {(game, team): (champion, at) for game, team, champion, at in store.rows(query)}


@kept
def first_inhibitors(store: Store) -> dict[int, Fall]:
    c = t.takes.c
    query = select(c.game, c.t, c.lane, c.team).where(c.kind == "inhibitor")
    out: dict[int, Fall] = {}
    for game, at, lane, team in store.rows(query.order_by(c.game, c.t, c.lane)):
        first, first_lane, taker = out.setdefault(game, (at, lane, team))
        if first == at:
            out[game] = (
                first,
                lane if first_lane == lane else None,
                team if taker == team else None,
            )
    return out


@kept
def vision_events(store: Store) -> tuple[dict[TeamGame, list[Take]], dict[TeamGame, list[Ward]]]:
    c, w = t.takes.c, t.ward_places.c
    takes = select(c.game, c.team, c.kind, c.t).where(c.kind.in_(VISION_KINDS))
    wards = select(w.game, w.team, w.t, w.x, w.y).where(w.x.is_not(None))
    out_takes: dict[TeamGame, list[Take]] = defaultdict(list)
    out_wards: dict[TeamGame, list[Ward]] = defaultdict(list)
    for game, team, kind, at in store.rows(takes.order_by(c.game, c.team, c.t, c.kind)):
        out_takes[game, team].append((kind, at))
    for game, team, at, x, y in store.rows(wards.order_by(w.game, w.team, w.t)):
        out_wards[game, team].append((at, x, y))
    return out_takes, out_wards


@kept
def gold_leads(store: Store, minutes: tuple[int, ...]) -> dict[TeamGame, dict[int, float]]:
    c = t.gold_leads.c
    query = (
        select(c.game, c.team, c.minute, c.gold_lead)
        .where(c.minute.in_(minutes))
        .order_by(c.game, c.team, c.minute)
    )
    out: dict[TeamGame, dict[int, float]] = defaultdict(dict)
    for game, team, minute, lead in store.rows(query):
        out[game, team][minute] = lead
    return out
