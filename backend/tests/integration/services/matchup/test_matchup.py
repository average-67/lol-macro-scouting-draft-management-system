from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence
from lol_draft.core.rules import SERVED
from lol_draft.schemas.enums import CheckKey, StrengthReason, StrengthWord
from lol_draft.services.matchup import matchup
from support.world import Side, World

if TYPE_CHECKING:
    import pytest

    from lol_draft.dao.store import Store
    from support.world import Open

P1 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
P2 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
PAIR = ("alpha", "beta")


def season(a_wins: int, b_wins: int, games: int = 12, *, b_league: str = "LCS") -> World:
    db = World()
    for i in range(games):
        db.game(Side("alpha", P1), Side("c", P2), winner="blue" if i < a_wins else "red")
        db.game(
            Side("beta", P1), Side("c", P2), winner="blue" if i < b_wins else "red", league=b_league
        )
    return db


def test_edge(store: Open) -> None:
    out = matchup.strength(store(season(12, 6)), "all", *PAIR)
    assert (out.word, out.favourite, out.reason, out.season) == (
        StrengthWord.edge,
        "alpha",
        None,
        2026,
    )
    assert (out.records["alpha"].count, out.records["alpha"].total) == (12, 12)
    assert (out.records["beta"].count, out.records["beta"].total) == (6, 12)


def test_fifteen_point_gap_is_a_edge(store: Open) -> None:
    out = matchup.strength(store(season(12, 9, games=20)), "all", *PAIR)

    assert (out.word, out.favourite) == (StrengthWord.edge, "alpha")


def test_close(store: Open) -> None:
    out = matchup.strength(store(season(7, 6)), "all", *PAIR)
    assert out.word == StrengthWord.close


def test_too_few_games(store: Open) -> None:
    out = matchup.strength(store(season(7, 6, games=9)), "all", *PAIR)
    assert (out.word, out.reason) == (StrengthWord.none, StrengthReason.too_few_games)


def test_no_shared_league(store: Open) -> None:
    out = matchup.strength(store(season(12, 6, b_league="LEC")), "all", *PAIR)
    assert (out.word, out.reason) == (StrengthWord.none, StrengthReason.no_shared_league)


def test_the_bans_between_the_two_teams(league_store: Store) -> None:
    comfort = {"tltop": ["Gnar", "Jax", "Ornn"], "tljungle": ["Sejuani"], "tlmid": []}
    out = matchup.build(league_store, "all", "c9", "tl", comfort)
    zed = next(b for b in out.team_bans if b.subject == "Zed")
    assert (zed.rate.count, zed.rate.total) == (4, 8)
    assert (zed.action, zed.why) == ("ban", "banned_against_opponent")
    assert [(b.subject, b.rate.count, b.rate.total) for b in out.opponent_bans] == [("Zeri", 8, 8)]
    assert [(p.player, p.left) for p in out.empty_pools] == [("tljungle", 1), ("tlmid", 0)]
    jungle = out.empty_pools[0]
    assert [(c.champion, c.games.count, c.games.total) for c in jungle.pool] == [
        ("Sejuani", 12, 12)
    ]
    assert out.empty_pools[1].pool == []


def test_one_meeting_has_its_bans(store: Open) -> None:
    db = World()
    db.game(Side("alpha", P1, bans=["Zed"]), Side("beta", P2, bans=["Zeri"]))
    out = matchup.build(store(db), "all", *PAIR, {})
    assert [b.subject for b in out.team_bans] == ["Zed"]
    assert [b.subject for b in out.opponent_bans] == ["Zeri"]


def test_side_by_game_counts_the_rival_by_game_number(league_store: Store) -> None:
    out = matchup.build(league_store, "all", "c9", "tl", {})
    assert [
        (g.game_number, g.side.count, g.side.total, g.first_pick.count) for g in out.side_by_game
    ] == [
        (1, 4, 8, 4),
        (2, 0, 4, 0),
    ]


def test_side_by_game_keeps_a_game_number_with_one_game(
    store: Open,
) -> None:
    db = World()
    for i, number in enumerate((1, 1, 2)):
        db.game(Side("alpha", P1), Side("beta", P2), number=number, series=f"series-{i}")
    out = matchup.build(store(db), "all", *PAIR, {})

    assert [(g.game_number, g.side.total) for g in out.side_by_game] == [(1, 2), (2, 1)]


def meetings(*games: tuple[str, str]) -> World:
    db = World()
    for blue, winner in games:
        red = "beta" if blue == "alpha" else "alpha"
        db.game(Side(blue, P1, bans=["Zed"]), Side(red, P2, bans=["Zeri"]), winner=winner)
    return db


def test_head_to_head_record_sides_and_game_numbers(league_store: Store) -> None:
    h2h = matchup.build(league_store, "all", "c9", "tl", {}).head_to_head
    assert h2h is not None
    assert [(r.count, r.total) for r in (h2h.games, h2h.series_won, h2h.blue, h2h.red)] == [
        (8, 8),
        (4, 4),
        (4, 4),
        (4, 4),
    ]
    assert (h2h.first_pick.count, h2h.first_pick.total) == (8, 8)
    assert {c.champion for c in h2h.team_picks} >= {"Jinx"}
    assert all(c.rate.total == 8 for c in h2h.team_picks + h2h.opponent_picks)


def test_one_meeting_has_a_head_to_head(store: Open) -> None:
    h2h = matchup.build(store(meetings(("alpha", "blue"))), "all", *PAIR, {}).head_to_head
    assert h2h is not None
    assert (h2h.games.count, h2h.games.total) == (1, 1)


def test_two_meetings_keep_their_record(store: Open) -> None:
    db = meetings(("alpha", "blue"), ("alpha", "blue"))
    h2h = matchup.build(store(db), "all", *PAIR, {}).head_to_head
    assert h2h is not None
    assert (h2h.games.count, h2h.games.total) == (2, 2)


def test_one_series_has_its_record(store: Open) -> None:
    db = World()
    for number in (1, 2):
        db.game(Side("alpha", P1), Side("beta", P2), series="s", number=number)
    h2h = matchup.build(store(db), "all", *PAIR, {}).head_to_head
    assert h2h is not None
    assert (h2h.games.total, h2h.series_won.count, h2h.series_won.total) == (2, 1, 1)


def test_a_side_with_one_game_is_shown(store: Open) -> None:
    db = meetings(("alpha", "blue"), ("alpha", "red"), ("beta", "blue"))
    h2h = matchup.build(store(db), "all", *PAIR, {}).head_to_head
    assert h2h is not None
    assert [(r.count, r.total) for r in (h2h.blue, h2h.red)] == [(1, 2), (0, 1)]


def test_two_and_two_sides_are_shown(store: Open) -> None:
    db = meetings(("alpha", "blue"), ("alpha", "red"), ("beta", "blue"), ("beta", "red"))
    h2h = matchup.build(store(db), "all", *PAIR, {}).head_to_head
    assert h2h is not None
    assert [(r.count, r.total) for r in (h2h.blue, h2h.red)] == [(1, 2), (1, 2)]


def test_the_win_chance_comes_from_both_ratings_and_the_side(store: Open) -> None:
    out = matchup.win_estimate(store(season(12, 6)), "all", *PAIR)
    assert out is not None
    assert 50 < out.red <= out.blue < 100
    assert (out.records["alpha"].count, out.records["alpha"].total) == (12, 12)


def test_no_win_chance_under_ten_rated_games(store: Open) -> None:
    assert matchup.win_estimate(store(season(5, 5, games=6)), "all", *PAIR) is None


def test_no_win_chance_before_either_team_has_a_rated_game(store: Open) -> None:
    assert matchup.win_estimate(store(season(5, 5, games=6)), "all", "gamma", "delta") is None


def test_no_win_chance_unless_the_evaluation_found_it_calibrated(
    store: Open, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setitem(SERVED, CheckKey.win_estimate, Evidence.history)
    assert matchup.win_estimate(store(season(12, 6)), "all", *PAIR) is None


def test_bans_on_player_counts_meetings_that_hit_his_comfort_pool(store: Open) -> None:
    db = World()
    for bans in (["Sejuani"], ["Sejuani"], ["Zed"]):
        db.game(Side("alpha", P1, bans=bans), Side("beta", P2))
    comfort = {"tljungle": ["Sejuani"], "tlmid": ["Syndra"]}
    out = matchup.build(store(db), "all", *PAIR, comfort)
    assert [(p.player, p.rate.count, p.rate.total) for p in out.bans_on_player] == [
        ("tljungle", 2, 3),
        ("tlmid", 0, 3),
    ]


def test_bans_on_player_is_empty_under_two_meetings(store: Open) -> None:
    db = World()
    db.game(Side("alpha", P1, bans=["Sejuani"]), Side("beta", P2))
    out = matchup.build(store(db), "all", *PAIR, {"tljungle": ["Sejuani"]})
    assert out.bans_on_player == []


def test_blocks_carry_the_kind_of_their_accuracy_row(store: Open) -> None:
    db = World()
    db.game(Side("alpha", P1), Side("beta", P2))
    db.game(Side("alpha", P1), Side("beta", P2))
    out = matchup.build(store(db), "all", *PAIR, {})
    assert out.head_to_head is not None
    assert out.head_to_head.kind == "head_to_head"


def test_a_team_with_no_season_at_all_has_no_word(store: Open) -> None:
    db = World()
    db.game(Side("alpha", P1), Side("beta", P2), season=None)
    conn = store(db)
    assert matchup.strength(conn, "all", *PAIR).word == StrengthWord.none
    assert matchup.win_estimate(conn, "all", *PAIR) is None
