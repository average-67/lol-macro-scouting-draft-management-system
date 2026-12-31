from typing import TYPE_CHECKING

from sqlalchemy import and_, func, or_, select

from lol_draft.core.maps import LANING_END
from lol_draft.dao import tables as t
from lol_draft.dao.store import kept

if TYPE_CHECKING:
    from sqlalchemy import Table

    from lol_draft.dao.reads.games import Row
    from lol_draft.dao.reads.objectives import TeamGame
    from lol_draft.dao.store import Store


def _by_team_game(store: Store, table: Table) -> dict[TeamGame, Row]:
    return {(r["game"], r["team"]): r for r in store.dicts(select(table))}


@kept
def tactics(store: Store) -> dict[TeamGame, Row]:
    return _by_team_game(store, t.tactics)


@kept
def barons(store: Store) -> dict[TeamGame, Row]:
    return _by_team_game(store, t.barons)


@kept
def soul_dragons(store: Store) -> dict[TeamGame, int]:
    c = t.takes.c
    query = (
        select(c.game, c.team, func.count())
        .where(c.kind == "dragon", c.dragon != "elder")
        .group_by(c.game, c.team)
    )
    return {(game, team): n for game, team, n in store.rows(query)}


@kept
def early_scuttles(store: Store) -> dict[TeamGame, int]:
    c = t.takes.c
    query = (
        select(c.game, c.team, func.count())
        .where(c.kind == "scuttle", c.t < LANING_END)
        .group_by(c.game, c.team)
    )
    return {(game, team): n for game, team, n in store.rows(query)}


@kept
def jungler_kills(store: Store) -> dict[TeamGame, dict[str | None, int]]:
    c, seat = t.kills.c, t.player_games.c
    jungler = and_(seat.game == c.game, seat.team == c.team, seat.role == "jungle")
    helped = or_(seat.player == c.killer, seat.player == func.any(c.assisters))
    query = (
        select(c.game, c.team, c.lane, func.count())
        .join(t.player_games, jungler)
        .where(c.t < LANING_END, helped)
        .group_by(c.game, c.team, c.lane)
    )
    out: dict[TeamGame, dict[str | None, int]] = {}
    for game, team, lane, n in store.rows(query):
        out.setdefault((game, team), {})[lane] = n
    return out


def assist_pairs(store: Store, team: str, games: list[int]) -> dict[tuple[str, str], int]:
    c = t.assist_pairs.c
    query = (
        select(c.killer, c.assister, func.sum(c.kills))
        .where(c.team == team, c.game == func.any(games))
        .group_by(c.killer, c.assister)
        .order_by(c.killer, c.assister)
    )
    return {(killer, assister): n for killer, assister, n in store.rows(query)}
