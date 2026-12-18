from typing import TYPE_CHECKING

from lol_draft.core.part import Part
from lol_draft.schemas.enums import CheckKey, PlayerTag, Role, TraitKey, Unit
from lol_draft.services import players
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from support.build_db import Connect


def test_players_rows_have_rates(build_db: Connection) -> None:
    out = players.build(build_db, "c9", "2026")
    assert [p.role for p in out.players] == list(Role)
    assert all(c.games.unit == Unit.games for p in out.players for c in p.champions)
    top = out.players[0]
    assert (top.played.x, top.played.n) == (16, 16)
    assert [(c.champion, c.games.x, c.won.x) for c in top.champions] == [
        ("Aatrox", 8, 8),
        ("Ornn", 8, 8),
    ]
    assert out.event == "LCS 2026 Spring"
    assert not out.stale
    assert out.also_played == []


def test_a_part_counts_only_its_games(build_db: Connection) -> None:
    top = players.build(build_db, "c9", "2026", Part(game_number=2)).players[0]
    assert (top.played.x, top.played.n) == (8, 8)
    assert [c.champion for c in top.champions] == ["Ornn"]


def test_a_player_new_this_split_is_tagged(connect: Connect) -> None:
    db = BuildDb()
    for event in ("LCS 2026 Spring", "LCS 2026 Summer"):
        for _ in range(3):
            db.game(
                Side("c9", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]),
                Side("tl", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]),
                event=event,
            )
    for p in db.players:  # in summer c9's mid is a newcomer
        if p["game"] in {"g3", "g4", "g5"} and p["player"] == "c9-mid":
            p["player"], p["name"] = "c9-new", "c9new"
    out = players.build(connect(db), "c9", "lcs-2026-summer")
    tags = {p.name: p.tags for p in out.players}
    assert tags["c9new"] == [PlayerTag.new_to_pro, PlayerTag.new_this_split]  # 3 pro games
    assert tags["c9top"] == []
    assert next(p for p in out.players if p.name == "c9new").before == []
    # one event only: nobody is new
    spring = players.build(connect(db), "c9", "lcs-2026-spring")
    assert all(PlayerTag.new_this_split not in p.tags for p in spring.players)


def test_a_champion_is_in_the_pool_by_decayed_score_not_by_count(connect: Connect) -> None:
    db = BuildDb()
    bot = ["Vi", "Ahri", "Jinx", "Nami"]
    rivals = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
    for champion in ["Aatrox"] * 3 + ["Ornn"]:
        db.game(Side("c9", [champion, *bot]), Side("tl", rivals))
    top = players.build(connect(db), "c9", "all").players[0]
    flags = {c.champion: (c.pool, c.games.x) for c in top.champions}
    assert flags == {"Aatrox": (True, 3), "Ornn": (False, 1)}


def test_traits_are_means_against_the_role_and_the_lane_opponent(connect: Connect) -> None:
    db = BuildDb()
    rivals = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
    for i in range(10):
        db.game(
            Side(
                "c9", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"], stats={"top": {"cs_at_15": 130.0}}
            ),
            Side("tl", rivals),
            series=f"s{i}",
        )
    top = players.build(connect(db), "c9", "all").players[0]
    traits = {t.trait: t for t in top.traits}
    lead = traits[TraitKey.cs_diff_15]
    assert (lead.value, lead.league) == (20.0, -20.0)  # tl's top is 20 behind; no other team
    assert (lead.rank, lead.ranked) == (1, 2)
    assert (lead.played.x, lead.played.n) == (10, 10)
    assert traits[TraitKey.damage_share].value == 0.2
    assert traits[TraitKey.vision_per_min].value == 1.0  # 30 over 30 minutes
    assert traits[TraitKey.gold_diff_15].value == 0.0
    assert lead.test == CheckKey.trait_cs_diff_15


def test_a_mover_shows_his_champions_with_the_other_team(connect: Connect) -> None:
    db = BuildDb()
    for event in ("LCS 2026 Spring", "LCS 2026 Summer"):
        for _ in range(3):
            db.game(
                Side("c9", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]),
                Side("tl", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]),
                event=event,
            )
    for p in db.players:
        if p["game"] in {"g0", "g1", "g2"} and p["player"] == "tl-mid":
            p["player"], p["name"] = "mover", "mover"
        if p["game"] in {"g3", "g4", "g5"} and p["player"] == "c9-mid":
            p["player"], p["name"] = "mover", "mover"
    out = players.build(connect(db), "c9", "lcs-2026-summer")
    mover = next(p for p in out.players if p.name == "mover")
    assert [(c.champion, c.games.x, c.games.n) for c in mover.before] == [("Syndra", 3, 3)]
