# The league beside a team's figure: the games the team did not play, and never the team's own.

from typing import TYPE_CHECKING

from lol_draft.core.evidence import Share
from lol_draft.core.part import WHOLE, Part
from lol_draft.schemas.enums import FirstThing, Trend
from lol_draft.schemas.enums import Side as Side_
from lol_draft.services import draft_habits, economy, jungle, objectives
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from support.build_db import Connect

ONE, TWO = list("ABCDE"), list("FGHIJ")


# c9 wins everything early in its three games; the other two teams split theirs
def _three_teams() -> BuildDb:
    db = BuildDb()
    for foe in ("tl", "fly", "tl"):
        db.game(
            Side("c9", ONE, extra={"dragons": 4}, lead={15: 2000.0}, towers=["top1:600"]),
            Side(foe, TWO, extra={"dragons": 0}, lead={15: -2000.0}, top_start=None),
        )
    for blue, red in (("tl", "fly"), ("fly", "tl")):
        db.game(
            Side(blue, ONE, lead={15: 300.0}, towers=["top1:700"]),
            Side(red, TWO, lead={15: -300.0}, top_start=False),
        )
    return db


def test_the_league_leaves_out_both_sides_of_the_teams_games(connect: Connect) -> None:
    conn = connect(_three_teams())
    gold, found = economy.build(conn, "c9", "2026"), objectives.build(conn, "c9", "2026")
    assert gold is not None
    assert found is not None
    at_15 = next(s for s in gold.ladder if s.minute == 15)
    assert (at_15.gold_diff, at_15.league_gold_diff) == (2000.0, 0.0)
    assert found.dragon_share.dragons == Share(count=12, total=12)
    assert found.dragon_share.league == Share(count=8, total=16)
    turret = found.first_turret.league
    assert turret is not None
    assert (turret.blue, turret.red) == (Share(count=2, total=2), Share(count=0, total=2))
    dragon = next(t for t in found.first_takes if t.first == FirstThing.dragon)
    assert dragon.league is not None
    assert dragon.league.blue == Share(count=2, total=2)


def test_a_side_slice_leaves_out_the_opponents_of_the_other_side(connect: Connect) -> None:
    conn = connect(_three_teams())
    record = draft_habits.build(conn, "c9", "2026").record
    assert record.league_blue == Share(count=2, total=2)
    after = draft_habits.build(conn, "tl", "2026").record
    assert after.league_blue == Share(count=1, total=1)  # c9 against fly


def test_the_league_beside_a_slice_is_the_same_slice_of_the_league(connect: Connect) -> None:
    conn = connect(_three_teams())

    def games(part: Part) -> int:
        return draft_habits.build(conn, "tl", "2026", part).champions[0].league.total

    assert games(WHOLE) == games(Part(game_number=1)) == 2
    assert games(Part(side=Side_.red)) == 1


# the opponent's start is known and the team's is not: still a game of the team
def test_a_game_of_the_team_with_an_unknown_start_stays_out_of_the_league(connect: Connect) -> None:
    found = jungle.build(connect(_three_teams()), "tl", "2026")
    assert found is not None
    assert (found.league.blue, found.league.red) == (
        Share(count=1, total=1),
        Share(count=0, total=0),
    )


def test_the_event_line_of_wards_cleared_is_other_teams_only(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(3):
        db.game(Side("c9", ONE, extra={"wards_cleared": 90}), Side("tl", TWO))
        db.game(Side("fly", ONE), Side("tl", TWO))
    found = objectives.build(connect(db), "c9", "2026")
    assert found is not None
    wards = found.wards_cleared
    assert (wards.wards_cleared_per_min, wards.league_wards_cleared_per_min) == (3.0, 0.3333)


def test_a_figure_over_one_game_is_never_the_leagues(connect: Connect) -> None:
    db = BuildDb()
    big = {"vision_score": 90.0, "wards_cleared": 90, "wards_bought": 90, "plates": ["top1:300"]}
    some = {"wards_bought": 30}
    db.game(Side("c9", ONE, gold_15=6000.0, extra=big), Side("tl", TWO, extra=some))
    for _ in range(3):
        db.game(Side("fly", ONE, extra=some), Side("tl", TWO, extra=some))
    conn = connect(db)
    gold, found = economy.build(conn, "c9", "2026"), objectives.build(conn, "c9", "2026")
    assert gold is not None
    assert gold.gd15 is not None
    assert gold.control_wards is not None
    assert gold.outer_plates is not None
    assert found is not None
    assert (gold.gd15.gold_at_15, gold.gd15.ahead_in) == (None, Share(count=1, total=1))
    assert economy.trend_of(None, 1) == Trend.even
    assert (gold.control_wards.buys_per_min, gold.outer_plates.plates_per_game) == (None, None)
    assert found.vision.vision_per_min is None
    assert found.vision.league_vision_per_min == 2.0
    assert found.vision.games == Share(count=1, total=1)
    assert found.wards_cleared.wards_cleared_per_min is None


def test_a_league_without_games_is_none_and_not_zero(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(3):
        db.game(Side("c9", ONE), Side("tl", TWO))
    found = objectives.build(connect(db), "c9", "2026")
    assert found is not None
    assert (found.vision.vision_per_min, found.vision.league_vision_per_min) == (2.0, None)
