from typing import TYPE_CHECKING

from lol_draft.schemas.enums import JungleVerdict
from lol_draft.services import jungle
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from support.build_db import Connect


def test_jungle_like_league_below_30(build_db: Connection) -> None:
    out = jungle.build(build_db, "c9", "2026")
    assert out is not None
    assert out.team.n < 30
    assert out.verdict == JungleVerdict.like_league
    assert (out.league.blue.x, out.league.blue.n) == (20, 20)
    assert (out.follow_up.top_start.x, out.follow_up.top_start.n) == (40, 40)


def test_a_season_far_from_the_league_gets_a_verdict(connect: Connect) -> None:
    db = BuildDb()
    others = ["tl", "fly", "dig", "eg", "nrg"]
    for i in range(40):
        db.game(Side("c9", list("ABCDE")), Side(others[i % 5], list("FGHIJ"), top_start=False))
        db.game(
            Side(others[i % 5], list("ABCDE"), top_start=False),
            Side(others[(i + 1) % 5], list("FGHIJ"), top_start=False),
        )
    out = jungle.build(connect(db), "c9", "2026")
    assert out is not None
    assert out.team.n >= 30
    assert out.verdict == JungleVerdict.more_top
    tl = jungle.build(connect(db), "tl", "2026")
    assert tl is not None
    assert tl.verdict == JungleVerdict.like_league


# spring alone would flag c9 (always top, the rest never); over the season it starts like the league
def test_an_event_window_is_judged_on_the_season(connect: Connect) -> None:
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
    assert spring.verdict == JungleVerdict.like_league
    assert spring.split == "LCS 2026 Spring"
    assert (spring.league.blue.x, spring.league.blue.n) == (35, 35)


def test_bh_keeps_order() -> None:
    assert jungle.bh([0.01, 0.04, 0.03]) == [0.03, 0.04, 0.04]
