from typing import TYPE_CHECKING

from lol_draft.core.evidence import Rate
from lol_draft.schemas.enums import Held, Role, Side, Unit
from lol_draft.services import draft_habits
from lol_draft.services.rows import Part
from support.build_db import BuildDb
from support.build_db import Side as Lineup

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from support.build_db import Connect


def test_lift_is_the_team_rate_minus_the_league_rate(build_db: Connection) -> None:
    out = draft_habits.build(build_db, "c9", "2026")
    assert out.games == 16
    vi = next(c for c in out.champions if c.champion == "Vi")
    assert (vi.picked.x, vi.picked.n) == (16, 16)
    assert (vi.league_picked.x, vi.league_picked.n) == (16, 40)
    assert vi.lift == 0.6
    assert vi.roles == {Role.jungle: 16}


def test_one_game_blind_pick_has_no_lift(connect: Connect) -> None:
    db = BuildDb()
    db.game(
        Lineup("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]),
        Lineup("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]),
    )

    top = next(b for b in draft_habits.build(connect(db), "a", "all").blind if b.role == Role.top)

    assert (top.rate.x, top.rate.n) == (1, 1)
    assert (top.league.x, top.league.n) == (0, 1)
    assert top.lift is None


def test_a_part_cuts_the_games_and_keeps_the_rival(build_db: Connection) -> None:
    red = draft_habits.build(build_db, "c9", "2026", part=Part(side=Side.red))
    assert red.games == 8
    assert {c.champion for c in red.champions} >= {"Ornn", "Gnar"}  # their picks and the rival's
    assert red.record.games.x == 8
    game1 = draft_habits.build(build_db, "c9", "2026", part=Part(game_number=1))
    assert [c.champion for c in game1.first_bans] == ["Zed"]
    assert [(s.side, s.first_pick, s.rate.x) for s in game1.starts if s.rate.x] == [
        (Side.blue, True, 8)
    ]


def test_target_bans_only_with_an_opponent(build_db: Connection) -> None:
    assert draft_habits.build(build_db, "c9", "2026").target_bans == []
    bans = draft_habits.build(build_db, "c9", "2026", "tl").target_bans
    zed = next(b for b in bans if b.champion == "Zed")
    assert (zed.rate.x, zed.rate.n, zed.others.x, zed.others.n) == (4, 8, 4, 8)


def _sequence_out(connect: Connect) -> draft_habits.DraftHabitsOut:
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


def test_pick_order_counts_picks_with_an_unknown_role(connect: Connect) -> None:
    out = _sequence_out(connect)
    jungle = next(r for r in out.pick_order if r.role == Role.jungle)
    assert (jungle.team[1].x, jungle.team[1].n) == (1, 1)


def test_missed_ban_keeps_its_numbered_slot(connect: Connect) -> None:
    out = _sequence_out(connect)
    bans = [slot for slot in out.slots if slot.kind.value == "ban"]
    assert bans[0].champions == []
    assert [c.champion for c in bans[1].champions] == ["Yone"]


def test_after_a_loss_they_take_red(build_db: Connection) -> None:
    out = draft_habits.build(build_db, "c9", "2026")
    assert out.after_loss is None  # c9 won every game 1
    assert out.after_win is not None
    assert (out.after_win.red.x, out.after_win.red.n) == (8, 8)


def _split_db(connect: Connect) -> Connection:
    db = BuildDb()
    for event, vi in (("LCS 2026 Spring", 8), ("LCS 2026 Summer", 1)):
        for i in range(8):
            jungle = "Vi" if i < vi else "Lee Sin"
            side = Lineup("c9", ["Aatrox", jungle, "Ahri", "Jinx", "Nami"], bans=["Zed"])
            db.game(
                side,
                Lineup("tl", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]),
                series=f"{event}-{i}",
                event=event,
            )
    return connect(db)


def test_held_compares_previous_split(connect: Connect) -> None:
    conn = _split_db(connect)
    summer = draft_habits.build(conn, "c9", "lcs-2026-summer")
    by_name = {c.champion: c for c in summer.champions}
    vi = by_name["Vi"]
    assert vi.previous is not None
    assert (vi.previous.x, vi.previous.n) == (8, 8)
    assert (vi.picked.x, vi.picked.n, vi.held) == (1, 8, Held.faded)  # 8/8 then
    assert by_name["Lee Sin"].held == Held.new  # 7/8 now, 0/8 then
    assert by_name["Aatrox"].held == Held.held
    assert summer.first_bans[0].held == Held.held
    spring = draft_habits.build(conn, "c9", "lcs-2026-spring")
    assert all(c.held is None and c.previous is None for c in spring.champions)


def test_specials_are_picks_well_above_the_league(build_db: Connection) -> None:
    out = draft_habits.build(build_db, "c9", "2026")
    assert ("Vi", 0.6) in [(s.champion, s.lift) for s in out.specials]
    assert [s.lift for s in out.specials] == sorted((s.lift for s in out.specials), reverse=True)
    assert all(s.lift >= 0.15 and s.picked.n >= 8 for s in out.specials)
    assert {s.champion for s in out.specials} <= {c.champion for c in out.champions}


def _games(x: int, n: int) -> Rate:
    return Rate(x=x, n=n, unit=Unit.games)


def test_held_needs_ranges_apart_and_8_games_each_side() -> None:
    # the old rule (share fell 0.15, or 0 then 1 now) flagged all three: inside chance
    assert draft_habits.held(_games(1, 8), _games(4, 8)) == Held.held
    assert draft_habits.held(_games(1, 8), _games(0, 8)) == Held.held
    assert draft_habits.held(_games(2, 8), _games(8, 8)) == Held.faded
    assert draft_habits.held(_games(6, 8), _games(0, 8)) == Held.new
    assert draft_habits.held(_games(0, 8), _games(0, 8)) == Held.held
    assert draft_habits.held(_games(0, 7), _games(8, 8)) is None  # now under 8 games
    assert draft_habits.held(_games(8, 8), _games(2, 7)) is None  # before under 8 games


def test_specials_need_the_99_9_percent_low_above_the_league() -> None:
    league = _games(16, 40)  # 0.4
    assert draft_habits.special(_games(16, 16), league, 0.6)
    assert not draft_habits.special(_games(7, 8), league, 0.475)  # lift and n pass: chance
    assert not draft_habits.special(_games(6, 8), league, 0.35)  # under the 99.9% bar
    assert not draft_habits.special(_games(5, 7), _games(1, 40), 0.7)  # under 8 games


def test_held_reads_the_season_before_for_a_season_window(connect: Connect) -> None:
    db = BuildDb()
    for season, vi in ((2025, 8), (2026, 1)):
        for i in range(8):
            jungle = "Vi" if i < vi else "Lee Sin"
            side = Lineup("c9", ["Aatrox", jungle, "Ahri", "Jinx", "Nami"])
            db.game(
                side,
                Lineup("tl", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]),
                series=f"{season}-{i}",
                event=f"LCS {season}",
                season=season,
            )
    out = draft_habits.build(connect(db), "c9", "2026")
    assert next(c for c in out.champions if c.champion == "Vi").held == Held.faded
    assert all(c.held is None for c in draft_habits.build(connect(db), "c9", "2025").champions)


def test_each_start_carries_its_won_record_and_the_league_one(build_db: Connection) -> None:
    out = draft_habits.build(build_db, "c9", "2026")

    def won(combos: list[draft_habits.Combo]) -> dict[tuple[Side, bool], tuple[int, ...]]:
        return {
            (c.side, c.first_pick): (c.won.x, c.won.n, c.league_won.x, c.league_won.n)
            for c in combos
        }

    assert won(out.starts) == {
        (Side.blue, True): (8, 8, 12, 12),
        (Side.blue, False): (0, 0, 0, 8),
        (Side.red, True): (8, 8, 8, 8),
        (Side.red, False): (0, 0, 0, 12),
    }
    assert out.after_win is not None
    assert won(out.after_win.combos)[Side.red, True] == (8, 8, 8, 8)
