from typing import TYPE_CHECKING

import pytest

from lol_draft.core.numbers.part import WHOLE, Part
from lol_draft.schemas.enums import GameResult, HistoryHow
from lol_draft.schemas.enums import Side as Side_
from lol_draft.services.champions import draft_habits
from lol_draft.services.game import objectives
from lol_draft.services.matches import history
from support.world import Side, World

if TYPE_CHECKING:
    from support.world import Open

P1 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
P2 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def world() -> World:
    db = World()
    for series in ("s1", "s2"):
        for number in (1, 2):
            db.game(Side("alpha", P1, bans=["Zed"]), Side("beta", P2), series=series, number=number)
    return db


def test_series_keys_are_date_and_both_slugs_numbered_on_a_repeat(store: Open) -> None:
    conn = store(world())
    assert history.series_keys(conn) == {
        1: "2026-01-10-alpha-beta",
        2: "2026-01-10-alpha-beta-2",
    }


def test_a_series_of_a_team_without_a_slug_has_no_key(store: Open) -> None:
    db = world()
    db.untracked = {"beta"}
    assert history.series_keys(store(db)) == {}


def test_the_series_keep_their_games_and_both_drafts(store: Open) -> None:
    conn = store(world())
    out = history.build(conn, "alpha", "all", frozenset({"2026-01-10-alpha-beta"}))
    assert out is not None
    assert [m.key for m in out.matches] == ["2026-01-10-alpha-beta-2", "2026-01-10-alpha-beta"]
    assert [m.replay for m in out.matches] == [False, True]
    game = out.matches[0].games[0]
    assert (game.picks, game.bans, game.their_picks, game.their_bans) == (P1, ["Zed"], P2, [])
    assert out.record.total == 4
    assert history.build(conn, "c", "all") is None


def test_a_series_with_one_win_each_is_level_not_lost(store: Open) -> None:
    db = World()
    for number, winner in ((1, "blue"), (2, "red")):
        db.game(Side("alpha", P1), Side("beta", P2), series="s1", number=number, winner=winner)
    out = history.build(store(db), "alpha", "all")
    assert out is not None
    assert [m.won for m in out.matches] == [None]
    assert (out.series_record.count, out.series_record.total) == (0, 1)


def test_the_cut_recounts_the_record(store: Open) -> None:
    conn = store(world())
    out = history.build(conn, "alpha", "all")
    assert out is not None
    by_ban = history.cut(out, history.Cut(champion="Zed"))
    assert by_ban.record.total == 4
    assert history.cut(out, history.Cut(opponent="gamma")).matches == []
    assert history.cut(out, history.Cut(opponent="beta", champion="Gnar")).record.total == 4
    assert history.cut(out, history.Cut(patch="0.1")).series_record.total == 0
    assert history.cut(out, history.Cut()) is out


def test_a_game_lists_its_draft_steps_and_who_played(store: Open) -> None:
    conn = store(world())
    out = history.build(conn, "alpha", "all")
    assert out is not None
    game = out.matches[0].games[0]
    assert [s.step for s in game.steps] == sorted(s.step for s in game.steps)
    assert {(s.who, s.side) for s in game.steps} == {("team", "blue"), ("opponent", "red")}
    assert len([s for s in game.steps if s.kind == "pick"]) == 10
    assert all((s.role is None) == (s.kind == "ban") for s in game.steps)
    assert len(game.players) == len(game.picks)


def test_the_cut_by_side_result_and_player(store: Open) -> None:
    conn = store(world())
    out = history.build(conn, "alpha", "all")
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


def test_games_carry_the_early_plan_and_what_happened(store: Open) -> None:
    db = World()
    for i in range(12):
        db.game(Side("alpha", P1), Side("beta", P2), series=f"s{i}")
    for t in db.teams:
        if t["team"] == "alpha":
            t["first_herald"] = (t["game"] - 1) % 2 == 0
    conn = store(db)
    out = history.build(conn, "alpha", "all")
    assert out is not None
    herald = sorted(
        (e.before.total, e.before.count, e.happened)
        for m in out.matches
        for e in m.games[0].early
        if e.first == "herald"
    )
    assert herald[0] == (0, 0, True)
    assert herald[-1] in {(10, 5, False), (10, 5, True)}
    assert [h[0] for h in herald] == [*range(11), 10]


FOE = ["Gnar", "Vi", "Syndra", "Xayah", "Rakan"]


def _around_ahri() -> World:
    db = World()
    db.game(Side("alpha", P1), Side("beta", P2), series="s1", number=1)
    db.game(Side("alpha", ["Ahri", *P1[:2], *P1[3:]]), Side("beta", P2), series="s1", number=2)
    db.game(Side("alpha", FOE, bans=["Ahri"]), Side("beta", P2), series="s2", number=1)
    db.game(Side("beta", P2, bans=["Ahri"]), Side("alpha", FOE), series="s2", number=2)
    db.game(Side("alpha", FOE), Side("beta", P1), series="s3", number=1)
    return db


@pytest.mark.parametrize("part", [WHOLE, Part(side=Side_.blue), Part(game_number=2)])
def test_the_games_behind_a_draft_count_are_the_games_it_counts(store: Open, part: Part) -> None:
    conn = store(_around_ahri())
    out = history.build(conn, "alpha", "all")
    habits = draft_habits.build(conn, "alpha", "all", part)
    assert out is not None

    def listed(champion: str, how: HistoryHow) -> int:
        by = history.Cut(champion=champion, how=how, side=part.side, game_number=part.game_number)
        return history.cut(out, by).record.total

    for c in habits.champions:
        assert listed(c.champion, HistoryHow.picked) == c.picked.count
        assert listed(c.champion, HistoryHow.banned) == c.banned.count
        assert listed(c.champion, HistoryHow.banned_against) == c.banned_against.count
    for first in habits.first_picks:
        assert listed(first.champion, HistoryHow.first_picked) == first.rate.count


def test_without_how_a_champion_keeps_every_game_he_was_in(store: Open) -> None:
    conn = store(_around_ahri())
    out = history.build(conn, "alpha", "all")
    assert out is not None
    assert history.cut(out, history.Cut(champion="Ahri")).record.total == 5
    picked = history.cut(out, history.Cut(champion="Ahri", how=HistoryHow.picked))
    assert picked.record.total == 2


def test_the_games_behind_a_first_clear_are_the_games_it_counts(store: Open) -> None:
    db = World()
    db.game(Side("alpha", P1, takes=[("scuttle", 200)]), Side("beta", P2), series="s1")
    db.game(Side("alpha", P1), Side("beta", P2), series="s2")
    db.game(Side("alpha", P1, takes=[("grubs", 400)]), Side("beta", P2), series="s3")
    conn = store(db)
    out = history.build(conn, "alpha", "all")
    found = objectives.build(conn, "alpha", "all")
    assert out is not None
    assert found is not None
    (clear,) = found.first_clears
    by = history.Cut(champion=clear.champion, how=HistoryHow.first_clear)
    assert history.cut(out, by).record.total == clear.games == 2
