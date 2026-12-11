from typing import TYPE_CHECKING

from lol_draft.services import jungle
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from support.build_db import Connect


def test_jungle_reads_the_team_and_its_league(build_db: Connection) -> None:
    out = jungle.build(build_db, "c9", "2026")
    assert out is not None
    assert (out.league.blue.x, out.league.blue.n) == (20, 20)
    assert (out.follow_up.top_start.x, out.follow_up.top_start.n) == (40, 40)


# an event window still reads the whole season of its latest split
def test_an_event_window_reads_the_season(connect: Connect) -> None:
    db = BuildDb()
    others = ["tl", "fly", "dig", "eg", "nrg"]
    for event, c9_top in (("LCS 2026 Spring", True), ("LCS 2026 Summer", False)):
        for i in range(35):
            db.game(
                Side("c9", list("ABCDE"), top_start=c9_top),
                Side(others[i % 5], list("FGHIJ"), top_start=not c9_top),
                event=event,
            )
    conn = connect(db)
    spring = jungle.build(conn, "c9", "lcs-2026-spring")
    assert spring is not None
    assert (spring.team.x, spring.team.n) == (35, 70)
    assert spring.split == "LCS 2026 Spring"
    assert (spring.league.blue.x, spring.league.blue.n) == (35, 35)
