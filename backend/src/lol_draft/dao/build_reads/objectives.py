# Takes, inhibitors, Control Wards and gold leads of the window's games.

from collections import defaultdict
from functools import cache
from typing import TYPE_CHECKING

from sqlalchemy import and_, func, select

from lol_draft.core.maps import (
    VISION_KINDS,
)
from lol_draft.dao import build_schema as bs
from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.build_reads.units import in_window
from lol_draft.dao.build_schema import games, players
from lol_draft.dao.run_cache import per_run

if TYPE_CHECKING:
    from sqlalchemy import Connection


# the team's own earliest take of each epic monster, by (game, team, kind): the time of its first
@per_run
@cache
def first_take_clocks(conn: Connection, window: str) -> dict[tuple[str, str, str], int]:
    takes = bs.objective_takes
    query = (
        select(takes.c.game, takes.c.team, takes.c.kind, func.min(takes.c.t))
        .join_from(takes, games, takes.c.game == games.c.game)
        .where(
            in_window(conn, window),
            Sources.of(games),
            Sources.of(takes),
            takes.c.kind.in_(("herald", "dragon", "grubs")),
            takes.c.t.is_not(None),
        )
        .group_by(takes.c.game, takes.c.team, takes.c.kind)
        .order_by(takes.c.game, takes.c.team, takes.c.kind)
    )
    return {(g, t, k): int(c) for g, t, k, c in conn.execute(query)}


# the team's first scuttle or grub kill of each game with the champion its jungler played:
# (champion, seconds) by (game, team)
@per_run
@cache
def jungle_first_clears(conn: Connection, window: str) -> dict[tuple[str, str], tuple[str, int]]:
    takes = bs.objective_takes
    first = (
        select(takes.c.game, takes.c.team, func.min(takes.c.t).label("t"))
        .where(takes.c.kind.in_(("scuttle", "grubs")), takes.c.t.is_not(None), Sources.of(takes))
        .group_by(takes.c.game, takes.c.team)
        .subquery()
    )
    query = (
        select(first.c.game, first.c.team, players.c.champion, first.c.t)
        .join_from(first, games, first.c.game == games.c.game)
        .join(
            players,
            and_(
                players.c.game == first.c.game,
                players.c.team == first.c.team,
                players.c.role == "jungle",
                players.c.champion.is_not(None),
            ),
        )
        .where(in_window(conn, window), Sources.of(games))
        .order_by(first.c.game, first.c.team, players.c.position)
    )
    out: dict[tuple[str, str], tuple[str, int]] = {}
    for game, team, champion, t in conn.execute(query):
        out.setdefault((game, team), (champion, int(t)))
    return out


# the first inhibitor that fell in each game: (seconds, lane, the team that took it); of two that
# fell in the same second the lane, or the team, is None where they differ
@per_run
@cache
def first_inhibitors(
    conn: Connection, window: str
) -> dict[str, tuple[int, str | None, str | None]]:
    falls = bs.inhibitors
    query = (
        select(falls.c.game, falls.c.t, falls.c.lane, falls.c.team)
        .join_from(falls, games, falls.c.game == games.c.game)
        .where(in_window(conn, window), Sources.of(games), Sources.of(falls))
        .order_by(falls.c.game, falls.c.t, falls.c.lane)
    )
    out: dict[str, tuple[int, str | None, str | None]] = {}
    for game, t, lane, team in conn.execute(query).fetchall():
        at, first_lane, taker = out.setdefault(game, (int(t), lane, team))
        if at == int(t):
            out[game] = (
                at,
                first_lane if first_lane == lane else None,
                team if taker == team else None,
            )
    return out


# a team's takes of the kinds `vision_before` counts and its Control Ward placements, both by
# (game, team): takes as (kind, seconds), placements as (seconds, x, y) in its own view
@per_run
@cache
def vision_events(
    conn: Connection, window: str
) -> tuple[
    dict[tuple[str, str], list[tuple[str, int]]],
    dict[tuple[str, str], list[tuple[int, float, float]]],
]:
    takes, wards = bs.objective_takes, bs.control_wards
    where = (in_window(conn, window), Sources.of(games))
    found = (
        select(takes.c.game, takes.c.team, takes.c.kind, takes.c.t)
        .join_from(takes, games, takes.c.game == games.c.game)
        .where(*where, Sources.of(takes), takes.c.kind.in_(VISION_KINDS), takes.c.t.is_not(None))
        .order_by(takes.c.game, takes.c.team, takes.c.t, takes.c.kind)
    )
    placed = (
        select(wards.c.game, wards.c.team, wards.c.t, wards.c.spot_x, wards.c.spot_y)
        .join_from(wards, games, wards.c.game == games.c.game)
        .where(
            *where,
            Sources.of(wards),
            wards.c.kind == "placed",
            wards.c.spot_x.is_not(None),
            wards.c.t.is_not(None),
        )
        .order_by(wards.c.game, wards.c.team, wards.c.t)
    )
    out_takes: dict[tuple[str, str], list[tuple[str, int]]] = defaultdict(list)
    out_wards: dict[tuple[str, str], list[tuple[int, float, float]]] = defaultdict(list)
    for game, team, kind, t in conn.execute(found):
        out_takes[(game, team)].append((kind, int(t)))
    for game, team, t, x, y in conn.execute(placed):
        out_wards[(game, team)].append((int(t), x, y))
    return out_takes, out_wards


# a team's gold lead over the other team at each checkpoint minute (5 to 30), by (game, team)
@per_run
@cache
def gold_leads(conn: Connection, window: str) -> dict[tuple[str, str], dict[int, float]]:
    points = bs.team_checkpoints
    query = (
        select(points.c.game, points.c.team, points.c.minute, points.c.gold_lead)
        .join_from(points, games, points.c.game == games.c.game)
        .where(
            in_window(conn, window),
            Sources.of(games),
            Sources.of(points),
            points.c.gold_lead.is_not(None),
            points.c.minute.between(5, 30),
        )
        .order_by(points.c.game, points.c.team, points.c.minute)
    )
    out: dict[tuple[str, str], dict[int, float]] = {}
    for game, team, minute, lead in conn.execute(query):
        out.setdefault((game, team), {})[minute] = lead
    return out
