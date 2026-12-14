from typing import TYPE_CHECKING

from lol_draft.schemas.enums import HeadToHeadWord, StrengthReason, StrengthWord, Unit
from lol_draft.services import matchup
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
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


def test_clear_edge(connect: Connect) -> None:
    out = matchup.strength(connect(season(12, 6)), "all", SLUGS)
    assert (out.word, out.favourite, out.reason, out.season) == (
        StrengthWord.clear_edge,
        "alpha",
        None,
        2026,
    )
    assert (out.records["alpha"].x, out.records["alpha"].n) == (12, 12)
    assert (out.records["beta"].x, out.records["beta"].n) == (6, 12)


def test_fifteen_point_gap_is_a_clear_edge(connect: Connect) -> None:
    out = matchup.strength(connect(season(12, 9, games=20)), "all", SLUGS)

    assert (out.word, out.favourite) == (StrengthWord.clear_edge, "alpha")


def test_close(connect: Connect) -> None:
    assert matchup.strength(connect(season(7, 6)), "all", SLUGS).word == StrengthWord.close


def test_too_few_games(connect: Connect) -> None:
    out = matchup.strength(connect(season(7, 6, games=9)), "all", SLUGS)
    assert (out.word, out.reason) == (StrengthWord.none, StrengthReason.too_few_games)


def test_no_shared_league(connect: Connect) -> None:
    out = matchup.strength(connect(season(12, 6, b_league="LEC")), "all", SLUGS)
    assert (out.word, out.reason) == (StrengthWord.none, StrengthReason.no_shared_league)


def test_head_to_head_bans_and_their_first_picks(build_db: Connection) -> None:
    comfort = {"tltop": ["Gnar", "Jax", "Ornn"], "tljungle": ["Sejuani"], "tlmid": []}
    out = matchup.build(build_db, "all", {"c9": "c9", "tl": "tl"}, comfort)
    zed = next(b for b in out.preview.our_bans if b.champion == "Zed")
    assert (zed.rate.x, zed.rate.n) == (4, 8)
    assert [(b.champion, b.rate.x, b.rate.n) for b in out.preview.their_bans_on_us] == [
        ("Zeri", 8, 8)
    ]
    assert out.preview.their_first_picks[0].rate.n == 12  # every tl game, not only against c9
    assert [(b.champion, b.rate.x, b.rate.n) for b in out.bans_aimed] == [("Zeri", 16, 16)]
    assert [(p.player, p.left) for p in out.empty_pools] == [("tljungle", 1), ("tlmid", 0)]
    jungle = out.empty_pools[0]
    assert [(c.champion, c.games.x, c.games.n) for c in jungle.pool] == [("Sejuani", 12, 12)]
    assert out.empty_pools[1].pool == []


def test_one_meeting_has_its_bans(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("a", P1, bans=["Zed"]), Side("b", P2, bans=["Zeri"]))
    out = matchup.build(connect(db), "all", SLUGS, {})
    assert [b.champion for b in out.preview.our_bans] == ["Zed"]
    assert [b.champion for b in out.preview.their_bans_on_us] == ["Zeri"]


def test_mirror_bans_pair_each_rank_with_its_own_ban_rate(build_db: Connection) -> None:
    out = matchup.build(build_db, "all", {"c9": "c9", "tl": "tl"}, {})
    pair = out.mirror_bans[0]
    assert (pair.ours, pair.theirs) == ("Yone", "Zeri")  # Zed and Yone tie at 4 of 8: by name
    assert (pair.ours_rate.x, pair.ours_rate.n, pair.ours_rate.unit) == (4, 8, Unit.meetings)
    assert (pair.theirs_rate.x, pair.theirs_rate.n) == (8, 8)


def test_one_meeting_has_its_mirror_bans(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("a", P1, bans=["Zed"]), Side("b", P2, bans=["Zeri"]))
    pair = matchup.build(connect(db), "all", SLUGS, {}).mirror_bans[0]
    assert (pair.ours, pair.theirs) == ("Zed", "Zeri")


def test_side_by_game_counts_the_rival_by_game_number(build_db: Connection) -> None:
    out = matchup.build(build_db, "all", {"c9": "c9", "tl": "tl"}, {})
    assert [(g.game_number, g.side.x, g.side.n, g.first_pick.x) for g in out.side_by_game] == [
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

    assert [(g.game_number, g.side.n) for g in out.side_by_game] == [(1, 2), (2, 1)]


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
    assert [(r.x, r.n) for r in (h2h.games, h2h.series_won, h2h.blue, h2h.red)] == [
        (8, 8),
        (4, 4),
        (4, 4),
        (4, 4),
    ]
    assert (h2h.first_pick.x, h2h.first_pick.n) == (8, 8)
    assert [(g.game_number, g.side.n) for g in h2h.by_game_number] == [(1, 4), (2, 4)]
    assert h2h.word == HeadToHeadWord.team_ahead
    assert {c.champion for c in h2h.our_picks} >= {"Jinx"}
    assert all(c.rate.n == 8 for c in h2h.our_picks + h2h.their_picks)


def test_one_meeting_has_a_head_to_head(connect: Connect) -> None:
    h2h = matchup.build(connect(meetings(("a", "blue"))), "all", SLUGS, {}).head_to_head
    assert h2h is not None
    assert (h2h.games.x, h2h.games.n) == (1, 1)


def test_two_meetings_have_no_clear_pattern(connect: Connect) -> None:
    db = meetings(("a", "blue"), ("a", "blue"))
    h2h = matchup.build(connect(db), "all", SLUGS, {}).head_to_head
    assert h2h is not None
    assert (h2h.games.x, h2h.games.n) == (2, 2)
    assert h2h.word == HeadToHeadWord.no_clear_pattern


def test_one_series_has_its_record(connect: Connect) -> None:
    db = BuildDb()
    for number in (1, 2):
        db.game(Side("a", P1), Side("b", P2), series="s", number=number)
    h2h = matchup.build(connect(db), "all", SLUGS, {}).head_to_head
    assert h2h is not None
    assert (h2h.games.n, h2h.series_won.x, h2h.series_won.n) == (2, 1, 1)


def test_a_side_with_one_game_is_shown(connect: Connect) -> None:
    db = meetings(("a", "blue"), ("a", "red"), ("b", "blue"))
    h2h = matchup.build(connect(db), "all", SLUGS, {}).head_to_head
    assert h2h is not None
    assert [(r.x, r.n) for r in (h2h.blue, h2h.red)] == [(1, 2), (0, 1)]


def test_two_and_two_sides_are_shown(connect: Connect) -> None:
    db = meetings(("a", "blue"), ("a", "red"), ("b", "blue"), ("b", "red"))
    h2h = matchup.build(connect(db), "all", SLUGS, {}).head_to_head
    assert h2h is not None
    assert [(r.x, r.n) for r in (h2h.blue, h2h.red)] == [(1, 2), (1, 2)]
