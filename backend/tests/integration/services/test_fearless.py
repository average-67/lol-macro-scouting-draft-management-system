from typing import TYPE_CHECKING

from lol_draft.core.rules import SERVED
from lol_draft.schemas.enums import CheckKey, Unit
from lol_draft.services import draft_habits, fearless
from lol_draft.services.pools import ban_states, lineup_pools
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from support.build_db import Connect

P1 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
P2 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def test_a_champion_picked_earlier_in_the_series_is_not_open(build_db: Connection) -> None:
    rows = {r.champion: r for r in fearless.build(build_db, "c9", "2026").champions}
    vi = rows["Vi"]
    assert [(r.x, r.n) for r in vi.team[:2]] == [(8, 8), (0, 0)]  # locked in every game 2
    assert vi.team[0].unit == Unit.chances
    ornn = rows["Ornn"]
    assert [(r.x, r.n) for r in ornn.team[:2]] == [(0, 8), (8, 8)]


def _proven_world() -> BuildDb:
    db = BuildDb()
    for _ in range(3):  # b's lineup plays Gnar, Sejuani, ... three times: a pool
        db.game(Side("a", P1), Side("b", P2))
    # a bans Gnar (proven by b's top) and Zed (nobody's) against b, b bans nothing
    db.game(Side("a", P1, bans=["Gnar", "Zed"]), Side("b", P2))
    return db


def test_bans_on_the_opponents_proven_champions_are_counted_from_earlier_games(
    connect: Connect,
) -> None:
    out = fearless.build(connect(_proven_world()), "a", "2026")
    assert (out.proven_bans.test, out.proven_bans.evidence) == (
        CheckKey.proven_bans,
        SERVED[CheckKey.proven_bans],
    )
    assert (out.proven_bans.team.x, out.proven_bans.team.n) == (1, 2)
    assert (out.proven_bans.league.x, out.proven_bans.league.n) == (0, 0)  # b banned nothing


def test_a_pool_never_holds_the_game_it_is_read_for(connect: Connect) -> None:
    pools = lineup_pools(connect(_proven_world()))
    assert pools["g0", "b"] == set()  # nothing played before the first game
    assert {"Gnar", "Sejuani"} <= pools["g3", "b"]


def _impact_world() -> BuildDb:
    db = BuildDb()
    for _ in range(2):
        db.game(Side("a", P1), Side("b", P2))
    db.game(Side("a", P1, bans=["Gnar"]), Side("b", P2))  # b's pool champion banned, b loses
    for _ in range(2):  # Gnar open, b wins
        db.game(Side("a", P1), Side("b", P2), winner="red")
    return db


def test_a_ban_on_a_pool_champion_is_counted_against_the_open_games(connect: Connect) -> None:
    states = ban_states(connect(_impact_world()))
    assert states["g2", "b"]["Gnar"] == "banned"
    assert states["g3", "b"]["Gnar"] == "open"
    assert states["g0", "b"] == {}  # no pool before two games
    out = draft_habits.build(connect(_impact_world()), "b", "2026")
    gnar = next(c for c in out.champions if c.champion == "Gnar")
    assert gnar.ban_impact is not None
    assert (gnar.ban_impact.banned.x, gnar.ban_impact.banned.n) == (0, 1)
    assert (gnar.ban_impact.open.x, gnar.ban_impact.open.n) == (2, 2)
    assert gnar.ban_impact.test == CheckKey.ban_impact
