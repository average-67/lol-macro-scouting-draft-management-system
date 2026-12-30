from typing import TYPE_CHECKING

from lol_draft.core.evidence import Share
from lol_draft.core.part import Part
from lol_draft.schemas.enums import Role, TraitKey
from lol_draft.services import champions, economy, history, items, players
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from support.build_db import Connect


def test_players_rows_have_rates(build_db: Connection) -> None:
    out = players.build(build_db, "c9", "2026")
    assert [p.role for p in out.players] == list(Role)
    top = out.players[0]
    assert (top.played.count, top.played.total) == (16, 16)
    assert [(c.champion, c.games.count, c.won.count) for c in top.champions] == [
        ("Aatrox", 8, 8),
        ("Ornn", 8, 8),
    ]
    assert out.event == "LCS 2026 Spring"
    assert out.also_played == []


def test_a_part_counts_only_its_games(build_db: Connection) -> None:
    top = players.build(build_db, "c9", "2026", Part(game_number=2)).players[0]
    assert (top.played.count, top.played.total) == (8, 8)
    assert [c.champion for c in top.champions] == ["Ornn"]


def test_a_player_new_this_split_is_a_rookie(connect: Connect) -> None:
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
    by_name = {p.name: p for p in out.players}
    assert by_name["c9new"].rookie  # 3 pro games
    assert not by_name["c9top"].rookie
    assert by_name["c9new"].before == []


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
    for i in range(10):  # a third pair of teams, level in the lane: the league leaves c9 and tl out
        db.game(Side("a", rivals), Side("b", rivals), series=f"x{i}")
    top = players.build(connect(db), "c9", "all").players[0]
    traits = {t.trait: t for t in top.traits}
    lead = traits[TraitKey.cs_diff_15]
    assert (lead.value, lead.league) == (20.0, 0.0)  # tl's top is 20 behind, not the league's lead
    assert (lead.rank, lead.ranked) == (1, 4)
    assert (lead.played.count, lead.played.total) == (10, 10)
    assert traits[TraitKey.damage_share].value == 0.2
    assert traits[TraitKey.vision_per_min].value == 1.0  # 30 over 30 minutes
    assert traits[TraitKey.gold_diff_15].value == 0.0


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
    assert [(c.champion, c.games.count, c.games.total) for c in mover.before] == [("Syndra", 3, 3)]


def test_before_leaves_out_games_after_the_player_joined(connect: Connect) -> None:
    db = BuildDb()
    lanes = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
    for event in ("LCS 2026 Spring", "LCS 2026 Summer", "LCS 2026 Fall"):
        mid = {"LCS 2026 Spring": "Syndra", "LCS 2026 Fall": "Orianna"}.get(event, "Azir")
        for _ in range(3):
            db.game(
                Side("c9", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]),
                Side("tl", [*lanes[:2], mid, *lanes[3:]]),
                event=event,
            )
    with_tl, with_c9 = {"g0", "g1", "g2", "g6", "g7", "g8"}, {"g3", "g4", "g5"}
    for p in db.players:
        if (p["game"] in with_tl and p["player"] == "tl-mid") or (
            p["game"] in with_c9 and p["player"] == "c9-mid"
        ):
            p["player"], p["name"] = "mover", "mover"
    out = players.build(connect(db), "c9", "lcs-2026-summer")
    mover = next(p for p in out.players if p.name == "mover")
    assert [(c.champion, c.games.count) for c in mover.before] == [("Syndra", 3)]


def test_pool_names_its_source_and_games(build_db: Connection) -> None:
    top = players.build(build_db, "c9", "2026").players[0]
    assert (top.source, top.pool_games) == ("pro_games", 16)


def test_open_picked_counts_picks_when_the_champion_was_open(connect: Connect) -> None:
    db = BuildDb()
    me = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
    rivals = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
    for _ in range(3):  # Aatrox enters his pool after two games
        db.game(Side("c9", me), Side("tl", rivals))
    db.game(Side("c9", ["Ornn", *me[1:]]), Side("tl", rivals))  # open, not picked
    db.game(Side("c9", ["Ornn", *me[1:]], bans=[]), Side("tl", rivals, bans=["Aatrox"]))  # banned
    top = players.build(connect(db), "c9", "2026").players[0]
    aatrox = next(c for c in top.champions if c.champion == "Aatrox")
    assert aatrox.open_picked is not None
    assert (aatrox.open_picked.count, aatrox.open_picked.total) == (1, 2)


C9 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
TL = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def test_a_game_a_listed_player_sat_out_is_not_his(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(3):
        db.game(Side("c9", C9), Side("tl", TL))
    top = next(p for p in db.players if p["player"] == "c9-top" and p["game"] == "g2")
    db.players.append(top | {"player": "c9-sub", "name": "sub", "position": 99})
    top["champion"] = None  # listed sixth, and the sub played
    conn = connect(db)
    out = players.build(conn, "c9", "all")
    assert out.players[0].name == "sub"
    assert [(p.name, p.played) for p in out.also_played] == [("c9top", Share(count=2, total=3))]
    lines = economy.build(conn, "c9", "all")
    assert lines is not None
    assert (lines.players[0].name, lines.players[0].games) == ("sub", 1)
    assert lines.roles[0].games == 1
    built = items.build(conn, "c9", "all")
    assert built is not None
    assert "c9top" not in [p.name for p in built.players]


def test_a_player_spelled_two_ways_has_his_latest_name_everywhere(connect: Connect) -> None:
    db = BuildDb()
    for _ in range(3):
        db.game(Side("c9", C9), Side("tl", TL))
    for p in db.players:
        if p["player"] == "c9-support":
            p["name"] = "Ignar" if p["game"] == "g2" else "IgNar"
    conn = connect(db)
    slugs = {"c9": "c9", "tl": "tl"}
    games = history.build(conn, "c9", "all", history.Names(slugs, history.series_keys(conn, slugs)))
    built = items.build(conn, "c9", "all")
    shown = champions.build(conn, "c9", "all")
    assert games is not None
    assert built is not None
    assert shown is not None
    assert players.build(conn, "c9", "all").players[-1].name == "Ignar"
    assert built.players[-1].name == "Ignar"
    nami = next(c for c in shown.champions if c.champion == "Nami")
    assert [(p.name, p.rate) for p in nami.players] == [("Ignar", Share(count=3, total=3))]
    assert history.cut(games, history.Cut(player="Ignar")).record.total == 3
