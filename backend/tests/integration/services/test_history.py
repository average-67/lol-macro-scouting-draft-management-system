from typing import TYPE_CHECKING

from lol_draft.services import history
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from support.build_db import Connect

P1 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
P2 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
SLUGS = {"a": "alpha", "b": "beta"}


# two series of the same pair on one day (games an hour apart), then one a day later
def world() -> BuildDb:
    db = BuildDb()
    for series in ("s1", "s2"):
        for number in (1, 2):
            db.game(Side("a", P1, bans=["Zed"]), Side("b", P2), series=series, number=number)
    return db


def test_series_keys_are_date_and_both_slugs_numbered_on_a_repeat(connect: Connect) -> None:
    conn = connect(world())
    assert history.series_keys(conn, SLUGS) == {
        "s1": "2026-01-10-alpha-beta",
        "s2": "2026-01-10-alpha-beta-2",
    }


def test_a_series_of_a_team_without_a_slug_has_no_key(connect: Connect) -> None:
    conn = connect(world())
    assert history.series_keys(conn, {"a": "alpha"}) == {}


def test_the_series_keep_their_games_and_both_drafts(connect: Connect) -> None:
    conn = connect(world())
    names = history.Names(
        SLUGS, history.series_keys(conn, SLUGS), frozenset({"2026-01-10-alpha-beta"})
    )
    out = history.build(conn, "a", "all", names)
    assert out is not None
    assert [m.key for m in out.matches] == ["2026-01-10-alpha-beta-2", "2026-01-10-alpha-beta"]
    assert [m.replay for m in out.matches] == [False, True]
    game = out.matches[0].games[0]
    assert (game.picks, game.bans, game.their_picks, game.their_bans) == (P1, ["Zed"], P2, [])
    assert out.record.total == 4
    assert history.build(conn, "c", "all", names) is None


def test_the_cut_recounts_the_record(connect: Connect) -> None:
    conn = connect(world())
    names = history.Names(SLUGS, history.series_keys(conn, SLUGS))
    out = history.build(conn, "a", "all", names)
    assert out is not None
    by_ban = history.cut(out, None, "Zed", None)
    assert by_ban.record.total == 4
    assert history.cut(out, "gamma", None, None).matches == []
    assert history.cut(out, "beta", "Gnar", None).record.total == 4
    assert history.cut(out, None, None, "0.1").series_record.total == 0
    assert history.cut(out, None, None, None) is out
