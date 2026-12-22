from typing import TYPE_CHECKING

import pytest

from lol_draft.core.evidence import Share
from lol_draft.core.part import WHOLE
from lol_draft.schemas.enums import Role
from lol_draft.services import champions, draft_habits, economy, items, objectives, players
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from support.build_db import Connect

C9 = ["Ambessa", "Vi", "Ahri", "Jinx", "Nami"]
TL = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
FORCE, SKY, CLEAVER = "Trinity Force", "Sundered Sky", "Black Cleaver"


# c9's top laner in three games: Ambessa twice, then Jayce (whose R is not counted); tl and fly
# play two games without c9
@pytest.fixture
def db() -> BuildDb:
    db = BuildDb()
    db.game(Side("c9", C9), Side("tl", TL))
    db.built(
        "c9",
        "top",
        [(600, FORCE), (1100, SKY), (1500, FORCE)],  # sold and bought again: one item
        boots=(500, "Plated Steelcaps"),
        runes=["Magical Footwear"],
        ultimates=[400, 700, 900],
        levels={6: 400, 11: 900},
    )
    db.built("tl", "top", [(300, SKY)], levels={6: 100})
    db.game(Side("tl", TL), Side("c9", C9), number=2)
    db.built("c9", "top", [(800, SKY), (1300, FORCE)], ultimates=[500], levels={6: 420, 11: 960})
    db.game(Side("c9", ["Jayce", *C9[1:]]), Side("tl", TL), first_pick="red", number=3)
    db.built("c9", "top", ultimates=[500], levels={6: 410})
    for clock in (700, 740):
        db.game(Side("tl", TL), Side("fly", C9))
        db.built("fly", "top", [(clock, CLEAVER)], levels={6: 380, 11: 860})
    return db


@pytest.fixture
def conn(connect: Connect, db: BuildDb) -> Connection:
    return connect(db)


def test_items_are_counted_over_the_games_with_a_finished_item(conn: Connection) -> None:
    out = items.build(conn, "c9", "2026")
    assert out is not None
    top = out.players[0]
    assert (top.role, top.name) == (Role.top, "c9top")
    assert (top.first_item_clock_s, top.first_item_games) == (700, Share(count=2, total=3))
    assert top.first_item_by_12 == Share(count=1, total=3)
    assert [(i.item, i.rate) for i in top.first_items] == [
        (SKY, Share(count=1, total=2)),
        (FORCE, Share(count=1, total=2)),
    ]
    assert [([i.item for i in p.items], p.rate) for p in top.first_two] == [
        ([SKY, FORCE], Share(count=2, total=2))
    ]
    assert [(i.item, i.rate) for i in top.boots] == [("Plated Steelcaps", Share(count=1, total=1))]
    assert [(r.rune, r.seen) for r in top.runes] == [("Magical Footwear", Share(count=1, total=3))]


# tl bought at 5:00 in a game against c9: not the league's
def test_the_league_beside_the_items_is_the_games_the_team_did_not_play(conn: Connection) -> None:
    out = items.build(conn, "c9", "2026")
    assert out is not None
    top = out.players[0]
    assert top.league_first_item_clock_s == 720
    assert top.league_first_item_by_12 == Share(count=1, total=4)


def test_a_clock_over_one_game_is_null_and_never_the_leagues(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("c9", C9), Side("tl", TL))
    db.built("c9", "top", [(600, FORCE)], ultimates=[400], levels={6: 400})
    for _ in range(2):
        db.game(Side("fly", C9), Side("tl", TL))
        db.built("fly", "top", [(700, FORCE)], levels={6: 380})
    conn = connect(db)
    out, stats = items.build(conn, "c9", "2026"), champions.build(conn, "c9", "2026")
    assert out is not None
    assert stats is not None
    top = out.players[0]
    assert (top.first_item_clock_s, top.league_first_item_clock_s) == (None, 700)
    ambessa = next(c for c in stats.champions if c.champion == "Ambessa")
    assert (ambessa.first_item_clock_s, ambessa.ultimates_per_game) == (None, None)


def test_a_champion_row_counts_its_own_games(conn: Connection) -> None:
    out = champions.build(conn, "c9", "2026")
    assert out is not None
    rows = {c.champion: c for c in out.champions}
    ambessa = rows["Ambessa"]
    assert ambessa.role == Role.top
    assert (ambessa.picked, ambessa.won) == (Share(count=2, total=3), Share(count=1, total=2))
    assert ambessa.blue == Share(count=1, total=2)
    assert ambessa.first_pick == Share(count=2, total=2)
    assert ambessa.by_game_number[:3] == [
        Share(count=1, total=1),
        Share(count=1, total=1),
        Share(count=0, total=1),
    ]
    assert [(p.name, p.rate) for p in ambessa.players] == [("c9top", Share(count=2, total=2))]
    assert [c.champion for c in ambessa.played_with] == ["Ahri", "Jinx", "Nami"]
    assert (ambessa.detail_games, ambessa.first_item_clock_s) == (2, 700)
    assert [(i.item, i.rate) for i in ambessa.items] == [
        (SKY, Share(count=2, total=2)),
        (FORCE, Share(count=2, total=2)),
    ]
    assert ambessa.ultimates_per_game == 2.0
    assert rows["Jayce"].ultimates_per_game is None


def test_the_champion_rows_add_up_to_the_draft_habits(conn: Connection) -> None:
    out = champions.build(conn, "c9", "2026")
    assert out is not None
    picked = {c.champion: c.picked for c in draft_habits.build(conn, "c9", "2026").champions}
    for name in {c.champion for c in out.champions}:
        assert sum(c.picked.count for c in out.champions if c.champion == name) == (
            picked[name].count
        )


def test_the_players_and_the_economy_answer_state_the_same_levels(conn: Connection) -> None:
    gold = economy.build(conn, "c9", "2026")
    assert gold is not None
    top = players.build(conn, "c9", "2026", WHOLE).players[0]
    assert gold.players[0].levels == top.levels
    six, eleven, sixteen = top.levels
    assert (six.clock_s, six.league_clock_s, six.games) == (410, 380, Share(count=3, total=3))
    assert (eleven.clock_s, eleven.games) == (930, Share(count=2, total=3))
    assert (sixteen.clock_s, sixteen.league_clock_s) == (None, None)
    assert sixteen.games == Share(count=0, total=3)


def test_a_cut_keeps_whole_rows(conn: Connection) -> None:
    out, built = champions.build(conn, "c9", "2026"), items.build(conn, "c9", "2026")
    assert out is not None
    assert built is not None
    tops = champions.cut(out, None, Role.top, None).champions
    assert [c.champion for c in tops] == ["Ambessa", "Jayce"]
    assert champions.cut(out, "c9mid", None, "Vi").champions == []
    assert [p.name for p in items.cut(built, None, Role.mid).players] == ["c9mid"]


def test_only_the_first_inhibitor_of_a_game_counts(connect: Connect) -> None:
    db = BuildDb()
    for falls in ([(1500, "mid", "c9"), (1400, "bot", "tl")], [(1600, "mid", "c9")], []):
        db.game(Side("c9", C9), Side("tl", TL))
        db.inhibitors += [
            {"game": f"g{len(db.games) - 1}", "t": t, "lane": lane, "team": team, "source": "grid"}
            for t, lane, team in falls
        ]
    found = objectives.build(connect(db), "c9", "2026")
    assert found is not None
    first = found.first_inhibitor
    assert first.took == Share(count=1, total=2)
    assert (first.clock_s, first.lost_clock_s, first.league_clock_s) == (None, None, None)
    assert [(x.lane, x.took.count, x.lost.count) for x in first.lanes] == [
        ("top", 0, 0),
        ("mid", 1, 0),
        ("bot", 0, 1),
    ]


def test_a_first_inhibitor_or_turret_in_the_same_second_is_neither_teams(connect: Connect) -> None:
    db = BuildDb()
    for falls in (
        [(1500, "mid", "c9"), (1500, "bot", "tl")],
        [(1600, "bot", "c9"), (1600, "top", "c9")],
    ):
        db.game(Side("c9", C9, towers=["top1:600"]), Side("tl", TL, towers=["bot1:600"]))
        db.inhibitors += [
            {"game": f"g{len(db.games) - 1}", "t": t, "lane": lane, "team": team, "source": "grid"}
            for t, lane, team in falls
        ]
    conn = connect(db)
    for team, took in (("c9", 1), ("tl", 0)):
        found = objectives.build(conn, team, "2026")
        assert found is not None
        first = found.first_inhibitor
        assert first.took == Share(count=took, total=2)
        assert all(x.took.count == x.lost.count == 0 for x in first.lanes)
        assert first.lanes[0].lost.total == 1 - took
        assert found.first_turret.took == Share(count=0, total=2)
