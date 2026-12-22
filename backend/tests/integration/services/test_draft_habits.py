from typing import TYPE_CHECKING

from lol_draft.core.part import Part
from lol_draft.schemas.enums import Side
from lol_draft.services import draft_habits
from support.build_db import BuildDb
from support.build_db import Side as Lineup

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from support.build_db import Connect


def test_a_champion_row_counts_picks_against_the_league(build_db: Connection) -> None:
    out = draft_habits.build(build_db, "c9", "2026")
    assert out.record.games.total == 16
    vi = next(c for c in out.champions if c.champion == "Vi")
    assert (vi.picked.count, vi.picked.total) == (16, 16)
    assert (vi.league.count, vi.league.total) == (0, 8)  # the games c9 did not play


def test_a_part_cuts_the_games_and_keeps_the_rival(build_db: Connection) -> None:
    red = draft_habits.build(build_db, "c9", "2026", part=Part(side=Side.red))
    assert red.record.games.total == 8
    assert {c.champion for c in red.champions} >= {"Ornn"}  # their pick; the rival's are not listed
    assert red.record.games.count == 8
    game1 = draft_habits.build(build_db, "c9", "2026", part=Part(game_number=1))
    assert [c.champion for c in game1.first_bans] == ["Zed"]
    assert [(s.side, s.first_pick, s.rate.count) for s in game1.starts if s.rate.count] == [
        (Side.blue, True, 8)
    ]


def _sequence_out(connect: Connect) -> draft_habits.HabitsOut:
    db = BuildDb()
    db.game(
        Lineup("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"], bans=["Zed", "Yone"]),
        Lineup("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]),
    )
    for action in db.draft:
        if action["team"] == "a" and action["seq"] == 7:
            action["role"] = None
        if action["team"] == "a" and action["seq"] == 1:
            action["champion"] = None
    return draft_habits.build(connect(db), "a", "all")


def test_first_pick_uses_the_pick_sequence_when_the_role_is_unknown(connect: Connect) -> None:
    out = _sequence_out(connect)
    assert [c.champion for c in out.first_picks] == ["Aatrox"]


def test_after_a_loss_they_take_red(build_db: Connection) -> None:
    out = draft_habits.build(build_db, "c9", "2026")
    assert out.after_loss is None  # c9 won every game 1
    assert out.after_win is not None
    assert (out.after_win.red.count, out.after_win.red.total) == (8, 8)


def test_each_start_carries_its_won_record_and_the_league_one(build_db: Connection) -> None:
    out = draft_habits.build(build_db, "c9", "2026")

    def won(combos: list[draft_habits.Combo]) -> dict[tuple[Side, bool], tuple[int, ...]]:
        return {
            (c.side, c.first_pick): (
                c.won.count,
                c.won.total,
                c.league_won.count,
                c.league_won.total,
            )
            for c in combos
        }

    assert won(out.starts) == {
        (Side.blue, True): (8, 8, 4, 4),
        (Side.blue, False): (0, 0, 0, 0),
        (Side.red, True): (8, 8, 0, 0),
        (Side.red, False): (0, 0, 0, 4),
    }
    assert out.after_win is not None
    assert won(out.after_win.combos)[Side.red, True] == (8, 8, 0, 0)


def test_champions_come_most_games_first(build_db: Connection) -> None:
    out = draft_habits.build(build_db, "c9", "2026")
    seen = [c.picked.count + c.banned.count + c.banned_against.count for c in out.champions]
    assert seen[0] == max(seen)


def test_repeats_and_game_numbers_are_served(build_db: Connection) -> None:
    out = draft_habits.build(build_db, "c9", "2026")
    assert out.repeats
    assert out.repeats[0].rate.total == 16
    assert out.by_game_number is not None
    assert [r.game_number for r in out.by_game_number] == [1, 2, 3, 4, 5]
    assert sum(r.games for r in out.by_game_number) == 16
    assert (
        draft_habits.build(build_db, "c9", "2026", part=Part(game_number=1)).by_game_number is None
    )
