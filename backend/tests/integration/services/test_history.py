from typing import TYPE_CHECKING

from lol_draft.schemas.enums import GameResult
from lol_draft.schemas.enums import Side as Side_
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
    by_ban = history.cut(out, history.Cut(champion="Zed"))
    assert by_ban.record.total == 4
    assert history.cut(out, history.Cut(opponent="gamma")).matches == []
    assert history.cut(out, history.Cut(opponent="beta", champion="Gnar")).record.total == 4
    assert history.cut(out, history.Cut(patch="0.1")).series_record.total == 0
    assert history.cut(out, history.Cut()) is out


def test_a_game_lists_its_draft_steps_and_who_played(connect: Connect) -> None:
    conn = connect(world())
    names = history.Names(SLUGS, history.series_keys(conn, SLUGS))
    out = history.build(conn, "a", "all", names)
    assert out is not None
    game = out.matches[0].games[0]
    assert [s.seq for s in game.steps] == sorted(s.seq for s in game.steps)
    assert {s.team for s in game.steps} == {"blue", "red"}
    assert len([s for s in game.steps if s.kind == "pick"]) == 10
    assert all((s.role is None) == (s.kind == "ban") for s in game.steps)
    assert len(game.players) == len(game.picks)


def test_the_cut_by_side_result_and_player(connect: Connect) -> None:
    conn = connect(world())
    names = history.Names(SLUGS, history.series_keys(conn, SLUGS))
    out = history.build(conn, "a", "all", names)
    assert out is not None
    games = [g for m in out.matches for g in m.games]
    for side in ("blue", "red"):
        got = history.cut(out, history.Cut(side=Side_(side))).record.total
        assert got == sum(g.side == side for g in games)
    for result in GameResult:
        got = history.cut(out, history.Cut(result=result)).record.total
        assert got == sum(g.won == (result is GameResult.won) for g in games)
    who = next(p for p in games[0].players if p)
    assert history.cut(out, history.Cut(player=who)).record.total >= 1
    assert history.cut(out, history.Cut(player="nobody")).matches == []
    assert history.cut(out, history.Cut(player=who, champion="Gnar")).matches == []


def test_games_carry_the_early_plan_and_what_happened(connect: Connect) -> None:
    db = BuildDb()
    for i in range(12):
        db.game(Side("a", P1), Side("b", P2), series=f"s{i}")
    for t in db.teams:
        if t["team"] == "a":
            t["first_herald"] = int(t["game"][1:]) % 2 == 0
    conn = connect(db)
    names = history.Names(SLUGS, history.series_keys(conn, SLUGS))
    out = history.build(conn, "a", "all", names)
    assert out is not None
    herald = sorted(
        (e.before.total, e.before.count, e.happened)
        for m in out.matches
        for e in m.games[0].early
        if e.first == "herald"
    )
    assert herald[0] == (0, 0, True)  # g0: no game before it
    assert herald[-1] in {(10, 5, False), (10, 5, True)}  # g10, g11: games g0-g9 / g1-g10
    assert [h[0] for h in herald] == [*range(11), 10]
