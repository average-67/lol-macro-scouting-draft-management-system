from typing import TYPE_CHECKING

from lol_draft.services.game import jungle
from support.world import Side, World

if TYPE_CHECKING:
    from lol_draft.dao.store import Store
    from support.world import Open


def test_jungle_reads_the_team_and_its_league(league_store: Store) -> None:
    out = jungle.build(league_store, "c9", "2026")
    assert out is not None
    assert (out.league.blue.count, out.league.blue.total) == (4, 4)


def test_an_event_window_reads_the_season(store: Open) -> None:
    db = World()
    others = ["tl", "fly", "dig", "eg", "nrg"]
    for event, c9_top in (("LCS 2026 Spring", True), ("LCS 2026 Summer", False)):
        for i in range(35):
            db.game(
                Side("c9", list("ABCDE"), top_start=c9_top),
                Side(others[i % 5], list("FGHIJ"), top_start=not c9_top),
                event=event,
            )
        db.game(Side("tl", list("ABCDE")), Side("fly", list("FGHIJ"), top_start=False), event=event)
    conn = store(db)
    spring = jungle.build(conn, "c9", "lcs-2026-spring")
    assert spring is not None
    assert (spring.team.count, spring.team.total) == (35, 70)
    assert spring.split == "LCS 2026 Spring"
    assert (spring.league.red.count, spring.league.red.total) == (0, 1)


def test_the_split_of_a_game_without_a_season_is_still_found(store: Open) -> None:
    db = World()
    for foe in ("tl", "fly"):
        db.game(Side("c9", list("ABCDE")), Side(foe, list("ABCDE")), season=None)
    db.game(Side("tl", list("ABCDE")), Side("fly", list("ABCDE")), season=None)
    out = jungle.build(store(db), "c9", "all")
    assert out is not None
    assert (out.team.total, out.league.blue.total) == (2, 1)
