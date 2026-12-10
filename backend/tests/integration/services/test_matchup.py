from typing import TYPE_CHECKING

from lol_draft.schemas.enums import StrengthReason, StrengthWord, Unit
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


def test_no_head_to_head_under_two_meetings(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("a", P1, bans=["Zed"]), Side("b", P2, bans=["Zeri"]))
    out = matchup.build(connect(db), "all", SLUGS, {})
    assert (out.preview.our_bans, out.preview.their_bans_on_us) == ([], [])


def test_mirror_bans_pair_each_rank_with_its_own_ban_rate(build_db: Connection) -> None:
    out = matchup.build(build_db, "all", {"c9": "c9", "tl": "tl"}, {})
    pair = out.mirror_bans[0]
    assert (pair.ours, pair.theirs) == ("Yone", "Zeri")  # Zed and Yone tie at 4 of 8: by name
    assert (pair.ours_rate.x, pair.ours_rate.n, pair.ours_rate.unit) == (4, 8, Unit.meetings)
    assert (pair.theirs_rate.x, pair.theirs_rate.n) == (8, 8)


def test_no_mirror_bans_under_the_floor(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("a", P1, bans=["Zed"]), Side("b", P2, bans=["Zeri"]))
    assert matchup.build(connect(db), "all", SLUGS, {}).mirror_bans == []


def test_side_by_game_counts_the_rival_by_game_number(build_db: Connection) -> None:
    out = matchup.build(build_db, "all", {"c9": "c9", "tl": "tl"}, {})
    assert [(g.game_number, g.side.x, g.side.n, g.first_pick.x) for g in out.side_by_game] == [
        (1, 4, 8, 4),
        (2, 0, 4, 0),
    ]


def test_side_by_game_drops_the_smallest_group_after_a_one_game_remainder(
    connect: Connect,
) -> None:
    db = BuildDb()
    for i, number in enumerate((1, 1, 2)):
        db.game(Side("a", P1), Side("b", P2), number=number, series=f"series-{i}")
    out = matchup.build(connect(db), "all", SLUGS, {})

    assert out.side_by_game == []
