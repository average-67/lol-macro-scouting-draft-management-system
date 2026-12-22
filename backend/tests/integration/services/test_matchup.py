from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence
from lol_draft.core.rules import SERVED
from lol_draft.schemas.enums import CheckKey, StrengthReason, StrengthWord
from lol_draft.services import matchup
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    import pytest
    from sqlalchemy import Connection

    from support.build_db import Connect

P1 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
P2 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
SLUGS = {"a": "alpha", "b": "beta"}


def season(a_wins: int, b_wins: int, games: int = 12, *, b_league: str = "LCS") -> BuildDb:
    db = BuildDb()
    for i in range(games):
        db.game(Side("a", P1), Side("c", P2), winner="blue" if i < a_wins else "red")
        db.game(
            Side("b", P1), Side("c", P2), winner="blue" if i < b_wins else "red", league=b_league
        )
    return db


def test_edge(connect: Connect) -> None:
    out = matchup.strength(connect(season(12, 6)), "all", SLUGS)
    assert (out.word, out.favourite, out.reason, out.season) == (
        StrengthWord.edge,
        "alpha",
        None,
        2026,
    )
    assert (out.records["alpha"].count, out.records["alpha"].total) == (12, 12)
    assert (out.records["beta"].count, out.records["beta"].total) == (6, 12)


def test_fifteen_point_gap_is_a_edge(connect: Connect) -> None:
    out = matchup.strength(connect(season(12, 9, games=20)), "all", SLUGS)

    assert (out.word, out.favourite) == (StrengthWord.edge, "alpha")


def test_close(connect: Connect) -> None:
    out = matchup.strength(connect(season(7, 6)), "all", SLUGS)
    assert out.word == StrengthWord.close


def test_too_few_games(connect: Connect) -> None:
    out = matchup.strength(connect(season(7, 6, games=9)), "all", SLUGS)
    assert (out.word, out.reason) == (StrengthWord.none, StrengthReason.too_few_games)


def test_no_shared_league(connect: Connect) -> None:
    out = matchup.strength(connect(season(12, 6, b_league="LEC")), "all", SLUGS)
    assert (out.word, out.reason) == (StrengthWord.none, StrengthReason.no_shared_league)


def test_the_bans_between_the_two_teams(build_db: Connection) -> None:
    comfort = {"tltop": ["Gnar", "Jax", "Ornn"], "tljungle": ["Sejuani"], "tlmid": []}
    out = matchup.build(build_db, "all", {"c9": "c9", "tl": "tl"}, comfort)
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


def test_one_meeting_has_its_bans(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("a", P1, bans=["Zed"]), Side("b", P2, bans=["Zeri"]))
    out = matchup.build(connect(db), "all", SLUGS, {})
    assert [b.subject for b in out.team_bans] == ["Zed"]
    assert [b.subject for b in out.opponent_bans] == ["Zeri"]


def test_side_by_game_counts_the_rival_by_game_number(build_db: Connection) -> None:
    out = matchup.build(build_db, "all", {"c9": "c9", "tl": "tl"}, {})
    assert [
        (g.game_number, g.side.count, g.side.total, g.first_pick.count) for g in out.side_by_game
    ] == [
        (1, 4, 8, 4),
        (2, 0, 4, 0),
    ]


def test_side_by_game_keeps_a_game_number_with_one_game(
    connect: Connect,
) -> None:
    db = BuildDb()
    for i, number in enumerate((1, 1, 2)):
        db.game(Side("a", P1), Side("b", P2), number=number, series=f"series-{i}")
    out = matchup.build(connect(db), "all", SLUGS, {})

    assert [(g.game_number, g.side.total) for g in out.side_by_game] == [(1, 2), (2, 1)]


def meetings(*games: tuple[str, str]) -> BuildDb:
    # (blue team, winner side) per game, each its own series
    db = BuildDb()
    for blue, winner in games:
        red = "b" if blue == "a" else "a"
        db.game(Side(blue, P1, bans=["Zed"]), Side(red, P2, bans=["Zeri"]), winner=winner)
    return db


def test_head_to_head_record_sides_and_game_numbers(build_db: Connection) -> None:
    h2h = matchup.build(build_db, "all", {"c9": "c9", "tl": "tl"}, {}).head_to_head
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


def test_one_meeting_has_a_head_to_head(connect: Connect) -> None:
    h2h = matchup.build(connect(meetings(("a", "blue"))), "all", SLUGS, {}).head_to_head
    assert h2h is not None
    assert (h2h.games.count, h2h.games.total) == (1, 1)


def test_two_meetings_keep_their_record(connect: Connect) -> None:
    db = meetings(("a", "blue"), ("a", "blue"))
    h2h = matchup.build(connect(db), "all", SLUGS, {}).head_to_head
    assert h2h is not None
    assert (h2h.games.count, h2h.games.total) == (2, 2)


def test_one_series_has_its_record(connect: Connect) -> None:
    db = BuildDb()
    for number in (1, 2):
        db.game(Side("a", P1), Side("b", P2), series="s", number=number)
    h2h = matchup.build(connect(db), "all", SLUGS, {}).head_to_head
    assert h2h is not None
    assert (h2h.games.total, h2h.series_won.count, h2h.series_won.total) == (2, 1, 1)


def test_a_side_with_one_game_is_shown(connect: Connect) -> None:
    db = meetings(("a", "blue"), ("a", "red"), ("b", "blue"))
    h2h = matchup.build(connect(db), "all", SLUGS, {}).head_to_head
    assert h2h is not None
    assert [(r.count, r.total) for r in (h2h.blue, h2h.red)] == [(1, 2), (0, 1)]


def test_two_and_two_sides_are_shown(connect: Connect) -> None:
    db = meetings(("a", "blue"), ("a", "red"), ("b", "blue"), ("b", "red"))
    h2h = matchup.build(connect(db), "all", SLUGS, {}).head_to_head
    assert h2h is not None
    assert [(r.count, r.total) for r in (h2h.blue, h2h.red)] == [(1, 2), (1, 2)]


def test_the_win_chance_comes_from_both_ratings_and_the_side(connect: Connect) -> None:
    out = matchup.win_estimate(connect(season(12, 6)), "all", SLUGS)
    assert out is not None
    assert 50 < out.red <= out.blue < 100  # alpha is the better team; no side edge yet
    assert (out.records["alpha"].count, out.records["alpha"].total) == (12, 12)


def test_no_win_chance_under_ten_rated_games(connect: Connect) -> None:
    assert matchup.win_estimate(connect(season(5, 5, games=6)), "all", SLUGS) is None


def test_no_win_chance_before_either_team_has_a_rated_game(connect: Connect) -> None:
    assert (
        matchup.win_estimate(
            connect(season(5, 5, games=6)), "all", {"gamma": "gamma", "delta": "delta"}
        )
        is None
    )


def test_no_win_chance_unless_the_evaluation_found_it_calibrated(
    connect: Connect, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setitem(SERVED, CheckKey.win_estimate, Evidence.history)
    assert matchup.win_estimate(connect(season(12, 6)), "all", SLUGS) is None


def test_bans_on_player_counts_meetings_that_hit_his_comfort_pool(connect: Connect) -> None:
    db = BuildDb()
    for bans in (["Sejuani"], ["Sejuani"], ["Zed"]):
        db.game(Side("a", P1, bans=bans), Side("b", P2))
    comfort = {"tljungle": ["Sejuani"], "tlmid": ["Syndra"]}
    out = matchup.build(connect(db), "all", SLUGS, comfort)
    assert [(p.player, p.rate.count, p.rate.total) for p in out.bans_on_player] == [
        ("tljungle", 2, 3),
        ("tlmid", 0, 3),
    ]


def test_bans_on_player_is_empty_under_two_meetings(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("a", P1, bans=["Sejuani"]), Side("b", P2))
    out = matchup.build(connect(db), "all", SLUGS, {"tljungle": ["Sejuani"]})
    assert out.bans_on_player == []


def test_blocks_carry_the_kind_of_their_accuracy_row(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("a", P1), Side("b", P2))
    db.game(Side("a", P1), Side("b", P2))
    out = matchup.build(connect(db), "all", SLUGS, {})
    assert out.head_to_head is not None
    assert out.head_to_head.kind == "head_to_head"


def test_a_game_without_a_season_does_not_stop_the_matchup(connect: Connect) -> None:
    db = season(12, 6)
    db.game(Side("a", P1), Side("b", P2), season=None, event="Showmatch")
    conn = connect(db)
    out = matchup.strength(conn, "all", SLUGS)
    assert (out.season, out.word, out.records["alpha"].total) == (2026, StrengthWord.edge, 12)
    assert matchup.win_estimate(conn, "all", SLUGS) is not None


def test_a_team_with_no_season_at_all_has_no_word(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("a", P1), Side("b", P2), season=None)
    conn = connect(db)
    assert matchup.strength(conn, "all", SLUGS).word == StrengthWord.none
    assert matchup.win_estimate(conn, "all", SLUGS) is None
