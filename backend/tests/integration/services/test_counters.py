from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence
from lol_draft.schemas.enums import FlagRule, WhyCode
from lol_draft.services import counters
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from support.build_db import Connect

C9 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
TL = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


# c9 plays 10 games in 5 series of two: it bans Zed in all 10; tl bans Vi in the first game of each
# series; two other teams play each other and ban Vi once in ten games
def world() -> BuildDb:
    db = BuildDb()
    for i in range(5):
        for number in (1, 2):
            db.game(
                Side("c9", C9, bans=["Zed"]),
                Side("tl", TL, bans=["Vi"] if number == 1 else ["Zeri"]),
                number=number,
                series=f"s{i}",
            )
    for i in range(10):
        db.game(
            Side("a", TL, bans=["Vi"] if i == 0 else ["Zeri"]),
            Side("b", TL, bans=["Zeri"]),
            series=f"o{i}",
        )
    return db


def test_a_ban_line_carries_its_series_and_a_pick_line_stays_history(connect: Connect) -> None:
    found = counters.build_flags(connect(world()), "c9", "all").flags
    zed = next(f for f in found if f.subject == "Zed")
    assert zed.why == FlagRule.ban_line
    assert (zed.rate.x, zed.rate.n, zed.rate.series_count) == (10, 10, 5)
    assert (zed.league.x, zed.league.n) == (0, 30)
    assert zed.threshold == 0.3
    vi = next(f for f in found if f.subject == "Vi" and f.why == FlagRule.pick_line)
    assert vi.evidence == Evidence.history
    assert vi.test is None
    assert vi.rate.series_count is None


def test_flags_need_eight_games(connect: Connect) -> None:
    db = BuildDb()
    for i in range(7):
        db.game(Side("c9", C9, bans=["Zed"]), Side("tl", TL), series=f"s{i}")
    assert counters.build_flags(connect(db), "c9", "all").flags == []


def test_protect_lists_the_most_played_picks_with_the_opponents_bans(connect: Connect) -> None:
    out: Connection = connect(world())
    found = counters.build_protect(out, "c9", "all").suggestions
    assert [s.subject for s in found] == ["Aatrox", "Ahri", "Jinx"]  # all 10 games: ties by name
    assert {s.why for s in found} == {WhyCode.most_played}
    assert counters.protect(counters.team_games(out, "all"), "c9") == found
    banned = counters.ban_rate([], 10)
    assert (banned.x, banned.n, banned.series_count) == (0, 10, 0)


def test_protect_counts_opponent_bans_of_the_pick(connect: Connect) -> None:
    db = world()
    for p in db.players:
        if p["team"] == "c9" and p["champion"] == "Aatrox":
            p["champion"] = "Vi"
    for d in db.draft:
        if d["team"] == "c9" and d["champion"] == "Aatrox":
            d["champion"] = "Vi"
    found = counters.build_protect(connect(db), "c9", "all").suggestions
    vi = next(s for s in found if s.subject == "Vi")
    assert (vi.rate.x, vi.rate.n, vi.rate.series_count) == (5, 10, 5)
    assert vi.league is not None
    assert (vi.league.x, vi.league.n) == (1, 20)  # the other teams' games: one Vi ban in 20 sides
    assert vi.evidence == Evidence.repeats
