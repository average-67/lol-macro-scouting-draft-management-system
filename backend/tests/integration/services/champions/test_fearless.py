from typing import TYPE_CHECKING

from lol_draft.services.champions import draft_habits, fearless
from lol_draft.services.champions.pools import ban_states, lineup_pools
from support.world import Side, World

if TYPE_CHECKING:
    from lol_draft.dao.store import Store
    from support.world import Open

P1 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
P2 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def test_a_champion_picked_earlier_in_the_series_is_not_open(league_store: Store) -> None:
    rows = {r.champion: r for r in fearless.build(league_store, "c9", "2026").champions}
    vi = rows["Vi"]
    assert [(r.count, r.total) for r in vi.team[:2]] == [(8, 8), (0, 0)]
    ornn = rows["Ornn"]
    assert [(r.count, r.total) for r in ornn.team[:2]] == [(0, 8), (8, 8)]


def _proven_world() -> World:
    db = World()
    for _ in range(3):
        db.game(Side("a", P1), Side("b", P2))
    db.game(Side("a", P1, bans=["Gnar", "Zed"]), Side("b", P2))
    return db


def test_bans_on_the_opponents_proven_champions_are_counted_from_earlier_games(
    store: Open,
) -> None:
    out = fearless.build(store(_proven_world()), "a", "2026")
    assert (out.proven_bans.team.count, out.proven_bans.team.total) == (1, 2)
    assert (out.proven_bans.league.count, out.proven_bans.league.total) == (
        0,
        0,
    )


def test_a_pool_never_holds_the_game_it_is_read_for(store: Open) -> None:
    pools = lineup_pools(store(_proven_world()))
    assert pools[1, "b"] == set()
    assert {"Gnar", "Sejuani"} <= pools[4, "b"]


def _impact_world() -> World:
    db = World()
    for _ in range(2):
        db.game(Side("a", P1), Side("b", P2))
    db.game(Side("a", P1, bans=["Gnar"]), Side("b", P2))
    for _ in range(2):
        db.game(Side("a", P1), Side("b", P2), winner="red")
    return db


def test_a_ban_on_a_pool_champion_is_counted_against_the_open_games(store: Open) -> None:
    states = ban_states(store(_impact_world()))
    assert states[3, "b"]["Gnar"] == "banned"
    assert states[4, "b"]["Gnar"] == "open"
    assert states[1, "b"] == {}
    out = draft_habits.build(store(_impact_world()), "b", "2026")
    gnar = next(c for c in out.champions if c.champion == "Gnar")
    assert gnar.ban_impact is not None
    assert (gnar.ban_impact.banned.count, gnar.ban_impact.banned.total) == (0, 1)
    assert (gnar.ban_impact.open.count, gnar.ban_impact.open.total) == (2, 2)
