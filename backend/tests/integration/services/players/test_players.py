from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Share
from lol_draft.core.numbers.part import Part
from lol_draft.schemas.enums import Role, TraitKey
from lol_draft.services.champions import items
from lol_draft.services.game import economy
from lol_draft.services.players import players
from support.world import Side, World

if TYPE_CHECKING:
    from lol_draft.dao.store import Store
    from support.world import Open


def test_players_rows_have_rates(league_store: Store) -> None:
    out = players.build(league_store, "c9", "2026")
    assert [p.role for p in out.players] == list(Role)
    top = out.players[0]
    assert (top.played.count, top.played.total) == (16, 16)
    assert [(c.champion, c.games.count, c.won.count) for c in top.champions] == [
        ("Aatrox", 8, 8),
        ("Ornn", 8, 8),
    ]
    assert out.event == "LCS 2026 Spring"
    assert out.also_played == []


def test_a_part_counts_only_its_games(league_store: Store) -> None:
    top = players.build(league_store, "c9", "2026", Part(game_number=2)).players[0]
    assert (top.played.count, top.played.total) == (8, 8)
    assert [c.champion for c in top.champions] == ["Ornn"]


def test_a_player_new_this_split_is_a_rookie(store: Open) -> None:
    db = World()
    for event in ("LCS 2026 Spring", "LCS 2026 Summer"):
        for _ in range(3):
            db.game(
                Side("c9", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]),
                Side("tl", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]),
                event=event,
            )
    for p in db.players:
        if p["game"] in {4, 5, 6} and p["player"] == "c9-mid":
            p["player"], p["name"] = "c9-new", "c9new"
    out = players.build(store(db), "c9", "lcs-2026-summer")
    by_name = {p.name: p for p in out.players}
    assert by_name["c9new"].rookie
    assert not by_name["c9top"].rookie
    assert by_name["c9new"].before == []


def test_traits_are_means_against_the_role_and_the_lane_opponent(store: Open) -> None:
    db = World()
    rivals = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
    for i in range(10):
        db.game(
            Side(
                "c9", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"], stats={"top": {"cs_at_15": 130.0}}
            ),
            Side("tl", rivals),
            series=f"s{i}",
        )
    for i in range(10):
        db.game(Side("a", rivals), Side("b", rivals), series=f"x{i}")
    top = players.build(store(db), "c9", "all").players[0]
    traits = {t.trait: t for t in top.traits}
    lead = traits[TraitKey.cs_diff_15]
    assert (lead.value, lead.league) == (20.0, 0.0)
    assert (lead.rank, lead.ranked) == (1, 4)
    assert (lead.played.count, lead.played.total) == (10, 10)
    assert traits[TraitKey.damage_share].value == 0.2
    assert traits[TraitKey.vision_per_min].value == 1.0
    assert traits[TraitKey.gold_diff_15].value == 0.0


def test_a_mover_shows_his_champions_with_the_other_team(store: Open) -> None:
    db = World()
    for event in ("LCS 2026 Spring", "LCS 2026 Summer"):
        for _ in range(3):
            db.game(
                Side("c9", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]),
                Side("tl", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]),
                event=event,
            )
    for p in db.players:
        if p["game"] in {1, 2, 3} and p["player"] == "tl-mid":
            p["player"], p["name"] = "mover", "mover"
        if p["game"] in {4, 5, 6} and p["player"] == "c9-mid":
            p["player"], p["name"] = "mover", "mover"
    out = players.build(store(db), "c9", "lcs-2026-summer")
    mover = next(p for p in out.players if p.name == "mover")
    assert [(c.champion, c.games.count, c.games.total) for c in mover.before] == [("Syndra", 3, 3)]


def test_before_leaves_out_games_after_the_player_joined(store: Open) -> None:
    db = World()
    lanes = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
    for event in ("LCS 2026 Spring", "LCS 2026 Summer", "LCS 2026 Fall"):
        mid = {"LCS 2026 Spring": "Syndra", "LCS 2026 Fall": "Orianna"}.get(event, "Azir")
        for _ in range(3):
            db.game(
                Side("c9", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]),
                Side("tl", [*lanes[:2], mid, *lanes[3:]]),
                event=event,
            )
    with_tl, with_c9 = {1, 2, 3, 7, 8, 9}, {4, 5, 6}
    for p in db.players:
        if (p["game"] in with_tl and p["player"] == "tl-mid") or (
            p["game"] in with_c9 and p["player"] == "c9-mid"
        ):
            p["player"], p["name"] = "mover", "mover"
    out = players.build(store(db), "c9", "lcs-2026-summer")
    mover = next(p for p in out.players if p.name == "mover")
    assert [(c.champion, c.games.count) for c in mover.before] == [("Syndra", 3)]
    assert mover.before_teams == ["tl"]


def test_open_picked_counts_picks_when_the_champion_was_open(store: Open) -> None:
    db = World()
    me = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
    rivals = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
    for _ in range(3):
        db.game(Side("c9", me), Side("tl", rivals))
    db.game(Side("c9", ["Ornn", *me[1:]]), Side("tl", rivals))
    db.game(Side("c9", ["Ornn", *me[1:]], bans=[]), Side("tl", rivals, bans=["Aatrox"]))
    top = players.build(store(db), "c9", "2026").players[0]
    aatrox = next(c for c in top.champions if c.champion == "Aatrox")
    assert aatrox.open_picked is not None
    assert (aatrox.open_picked.count, aatrox.open_picked.total) == (1, 2)
    assert sum(e.share.count for e in aatrox.open_by_event) == 1
    assert sum(e.share.total for e in aatrox.open_by_event) == 2


C9 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
TL = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def test_a_game_a_listed_player_sat_out_is_not_his(store: Open) -> None:
    db = World()
    for _ in range(3):
        db.game(Side("c9", C9), Side("tl", TL))
    top = next(p for p in db.players if p["player"] == "c9-top" and p["game"] == 3)
    top |= {"player": "c9-sub", "name": "sub"}
    conn = store(db)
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
