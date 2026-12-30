import json
from compression import zstd
from copy import deepcopy
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

import pytest

from lol_draft.ingest.align import Action, align
from lol_draft.ingest.game import parse_feed
from lol_draft.ingest.stream import merge
from support.grid import FakeGrid, FakeTeam, game

if TYPE_CHECKING:
    from collections.abc import Callable
    from pathlib import Path

    from lol_draft.ingest.stream import Json

PICKS = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
OTHER = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def _feed(tmp_path: Path, **extra: Any) -> Path:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    grid.add(
        "LEC - Spring 2026", datetime(2026, 3, 1, tzinfo=UTC), game(a, b, PICKS, OTHER, **extra)
    )
    grid.write()
    return next((tmp_path / "lol").glob("*.zst"))


def test_align_puts_missed_ban_on_its_step() -> None:
    steps: list[Action] = [("ban", "A", "x1"), ("ban", "B", "y1"), ("ban", "B", "y2")]
    # A missed its second ban (step 3): the next action is B's step-4 ban
    steps += [("ban", "A", "x3"), ("ban", "B", "y3")]
    steps += [("pick", t, f"p{i}") for i, t in enumerate("ABBAAB")]
    steps += [("ban", t, f"q{i}") for i, t in enumerate("BABA")]
    steps += [("pick", t, f"r{i}") for i, t in enumerate("BAAB")]
    aligned = align(steps)
    assert len(aligned) == 20
    assert aligned[2] == ("ban", "A", None)
    assert aligned[3] == ("ban", "B", "y2")


def test_parses_draft_players_and_teams(tmp_path: Path) -> None:
    games = parse_feed(_feed(tmp_path, dragons={"blue": 3, "red": 1}, first_tower="red"))
    assert len(games) == 1
    g = games[0]
    assert [s.champion for s in g.draft if s.kind == "pick"][:2] == ["Aatrox", "Gnar"]
    assert len(g.draft) == 20
    champions = {p.champion for p in g.players}
    assert champions == set(PICKS) | set(OTHER)
    blue = next(t for t in g.teams if t.side == "blue")
    red = next(t for t in g.teams if t.side == "red")
    assert (blue.dragons, red.dragons) == (3, 1)
    assert blue.first_dragon
    assert not blue.first_dragon or not red.first_dragon
    assert red.first_tower
    assert not blue.first_tower
    assert blue.first_blood


def test_missed_ban_is_a_null_step(tmp_path: Path) -> None:
    bans: list[str | None] = ["B0", None, "B2", "B3", "B4"]
    g = parse_feed(_feed(tmp_path, blue_bans=bans))[0]
    assert len(g.draft) == 20
    assert g.draft[2].champion is None
    assert g.draft[2].kind == "ban"


def test_draft_check_agrees_when_events_match_draft_actions(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path))[0]
    assert g.draft_check == "agree"


def _rewrite(path: Path, change: Callable[[list[Json]], None]) -> None:
    lines = [json.loads(x) for x in zstd.open(path, "rt").read().splitlines()]
    change(lines)
    with zstd.open(path, "wt") as out:
        out.writelines(json.dumps(env) + "\n" for env in lines)


def test_draft_check_flags_events_that_disagree_with_draft_actions(tmp_path: Path) -> None:
    path = _feed(tmp_path)

    def drop_first_pick_event(lines: list[Json]) -> None:
        for envelope in lines:
            picks = [e for e in envelope["events"] if e["type"] == "team-picked-character"]
            if picks:
                envelope["events"].remove(picks[0])
                return

    _rewrite(path, drop_first_pick_event)
    g = parse_feed(path)[0]
    assert g.draft_check == "differ"
    assert next(s.champion for s in g.draft if s.kind == "pick") == "Aatrox"


def test_rolled_back_game_is_dropped(tmp_path: Path) -> None:
    path = _feed(tmp_path)

    def roll_back(lines: list[Json]) -> None:
        gid = next(
            g["id"]
            for env in lines
            for e in env["events"]
            for g in (e.get("seriesState") or {}).get("games", [])
        )
        lines[-1]["events"].append(
            {"id": "rb", "type": "series-!started-game", "target": {"id": gid}}
        )

    _rewrite(path, roll_back)
    assert parse_feed(path) == []


def test_gold_at_15_and_wards(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path, gold_15={"Alptop": 6100.0}, wards={"blue": 40}))[0]
    top = next(p for p in g.players if p.champion == "Aatrox")
    assert top.gold_15 == 6100.0
    assert sum(p.wards_cleared for p in g.players if p.team == top.team) == 40


def test_checkpoint_lines_damage_share_and_purchases(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path, control_wards={"blue": (2, 1)}, minutes=30.0))[0]
    top = next(p for p in g.players if p.champion == "Aatrox")
    assert top.damage_share == 0.2
    assert top.xp_at_10 == pytest.approx(2000.0)
    assert top.xp_at_15 == pytest.approx(3000.0)
    assert top.cs_at_10 is not None
    assert top.cs_at_10 < (top.cs_at_15 or 0)
    assert top.cs_at_20 is None  # the fake feed ends its states at 16:00
    blue = next(t for t in g.teams if t.side == "blue")
    red = next(t for t in g.teams if t.side == "red")
    assert (blue.wards_bought, red.wards_bought) == (3, 0)


def test_gold_at_15_missing_when_game_ends_early(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path, minutes=13.0))[0]
    assert all(p.gold_15 is None for p in g.players)


def test_early_farm_and_jungle_start(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path, jungle_top={"blue": True, "red": False}))[0]
    jungler = next(p for p in g.players if p.champion == "Vi")
    support = next(p for p in g.players if p.champion == "Nami")
    assert jungler.neutral_early > jungler.minions_early
    assert support.minions_early < 20
    assert jungler.jungle_top is True
    enemy = next(p for p in g.players if p.champion == "Sejuani")
    assert enemy.jungle_top is False


@pytest.mark.parametrize("undo_action", ["!picked", None])
def test_reversed_pick_is_dropped(tmp_path: Path, undo_action: str | None) -> None:
    path = _feed(tmp_path)
    lines = [json.loads(x) for x in zstd.open(path, "rt").read().splitlines()]
    # drop draftActions so the parser falls back on events, then reverse the first pick
    for envelope in lines:
        for event in envelope["events"]:
            for g in (event.get("seriesState") or {}).get("games", []):
                g.pop("draftActions", None)
    first_pick = next(
        e for env in lines for e in env["events"] if e["type"] == "team-picked-character"
    )
    undo = dict(first_pick, id="undo", type="team-!picked-character")
    if undo_action is None:
        undo.pop("action")
    else:
        undo["action"] = undo_action
    lines[-1]["events"].insert(0, undo)
    with zstd.open(path, "wt") as out:
        out.writelines(json.dumps(env) + "\n" for env in lines)
    g = parse_feed(path)[0]
    picks = [s.champion for s in g.draft if s.kind == "pick"]
    assert "Aatrox" not in picks
    assert g.draft_check == "events_only"


def test_reversed_events_remove_only_their_effects(tmp_path: Path) -> None:
    path = _feed(
        tmp_path,
        dragons={"blue": 1},
        kills=[("blue", 240), ("red", 300)],
        control_wards={"blue": (2, 0)},
        towers=[("blue", "red-turret-top-1", 700), ("blue", "red-turret-mid-1", 800)],
        plates=[("blue", "top", 300), ("blue", "bot", 400)],
        monsters=[("blue", "VoidGrub", 500)],
    )
    lines = [json.loads(x) for x in zstd.open(path, "rt").read().splitlines()]
    events = [event for line in lines for event in line["events"]]
    types = [
        "player-completed-slayOceanDrake",
        "player-killed-player",
        "player-lost-item",
        "team-destroyed-tower",
        "team-completed-destroyTurretPlateTop",
        "player-completed-slayVoidGrub",
    ]
    for event_type in types:
        event = next(event for event in events if event["type"] == event_type)
        prefix, action, suffix = event_type.split("-", 2)
        undo = deepcopy(event)
        undo.update(
            id=f"undo-{event['id']}",
            type=f"{prefix}-!{action}-{suffix}",
            action=f"!{event['action']}",
        )
        for state in undo["seriesState"]["games"]:
            clock = state.get("clock") or {}
            clock["currentSeconds"] = int(clock.get("currentSeconds", 0)) + 1
            state["clock"] = clock
        lines[-1]["events"].append(undo)
    with zstd.open(path, "wt") as out:
        out.writelines(json.dumps(line) + "\n" for line in lines)

    blue, red = parse_feed(path)[0].teams

    assert (blue.dragons, blue.kills_10, red.kills_10) == (0, 0, 1)
    assert len(blue.ward_spots) == 1
    assert (blue.towers, blue.plates) == (["mid1:800"], ["bot:400"])
    assert (blue.objectives, blue.kill_spots, red.death_spots) == (
        [],
        [],
        [],
    )


def test_control_wards_by_half(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path, control_wards={"blue": (3, 1), "red": (0, 2)}))[0]
    blue = next(t for t in g.teams if t.side == "blue")
    red = next(t for t in g.teams if t.side == "red")
    assert (blue.control_wards, blue.control_wards_enemy) == (4, 1)
    assert (red.control_wards, red.control_wards_enemy) == (2, 2)


def test_cs_at_15_per_minute(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path))[0]
    mid = next(p for p in g.players if p.champion == "Ahri")
    assert mid.cs_15 is not None
    assert abs(mid.cs_15 - 8.3) < 0.3  # 8 minions + 0.3 monsters per minute


def test_cs_at_15_missing_in_short_games(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path, minutes=13.0))[0]
    assert all(p.cs_15 is None for p in g.players)


def _side(g: Any, side: str) -> Any:
    return next(t for t in g.teams if t.side == side)


def test_kills_scuttles_and_the_first_epic_monster(tmp_path: Path) -> None:
    g = parse_feed(
        _feed(
            tmp_path,
            kills=[("red", 200), ("blue", 400), ("blue", 700)],
            monsters=[
                ("blue", "RiftScuttlerTop", 210),
                ("red", "RiftScuttlerBot", 215),
                ("red", "VoidGrub", 330),
                ("blue", "CloudDrake", 400),
                ("blue", "Baron", 1500),
            ],
        )
    )[0]
    blue, red = _side(g, "blue"), _side(g, "red")
    assert (blue.kills_10, red.kills_10) == (1, 1)
    assert blue.first_blood_s == red.first_blood_s == 200
    assert (blue.first_scuttle, blue.scuttle_side) == (True, "top")
    assert (red.first_scuttle, red.scuttle_side) == (False, "bot")
    assert blue.first_epic == red.first_epic == "grubs"
    assert (blue.took_first_epic, red.took_first_epic) == (False, True)
    assert (blue.barons, red.barons) == (1, 0)


def test_invade_and_position_grids(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path, invade=("blue",), control_wards={"blue": (3, 1)}))[0]
    blue, red = _side(g, "blue"), _side(g, "red")
    assert (blue.invade, red.invade) == (True, False)
    assert len(blue.ward_grid) == len(blue.early_grid) == 400
    assert sum(blue.ward_grid) == 4
    assert sum(red.ward_grid) == 0
    assert sum(blue.early_grid) == 5 * 61  # five players, every 5 s from 2:00 to 7:00


def test_gold_lead_by_minute(tmp_path: Path) -> None:
    ahead = dict.fromkeys(("Alptop", "Alpjungle"), 9000.0)  # 5,000 each without it
    g = parse_feed(_feed(tmp_path, gold_15=ahead, minutes=20.0))[0]
    blue, red = _side(g, "blue"), _side(g, "red")
    assert len(blue.gold_lead) == 20  # one value per minute of a 20-minute game
    assert blue.gold_lead[0] == 0.0
    assert (blue.gold_lead[14], red.gold_lead[14]) == (8000.0, -8000.0)


def test_lane_setup_from_positions_before_2_30(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path, swap=("blue",)))[0]
    blue, red = g.teams
    assert (blue.setup, red.setup) == ("lane swap", "standard")


def test_objectives_in_order_with_grubs_as_one_take(tmp_path: Path) -> None:
    monsters = [("blue", "VoidGrub", 360), ("blue", "VoidGrub", 365), ("red", "CloudDrake", 420)]
    monsters += [("blue", "VoidGrub", 600)]
    g = parse_feed(_feed(tmp_path, monsters=monsters))[0]
    blue, red = g.teams
    assert blue.objectives == ["grubs:360", "grubs:600"]
    assert red.objectives == ["dragon:420"]


def test_map_spots_for_wards_kills_and_deaths(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path, control_wards={"blue": (2, 1)}, kills=[("blue", 240)]))[0]
    blue, red = g.teams
    support, jungler = g.players[4].player, g.players[1].player
    assert [(s.t, s.player) for s in blue.ward_spots] == [(300 + k, support) for k in range(3)]
    near, _, deep = blue.ward_spots
    assert near.x + near.y < 1 < deep.x + deep.y  # map view: own base at 0, enemy base at 2
    assert [(s.t, s.player) for s in blue.kill_spots] == [(240, jungler)]
    assert [(s.t, s.player) for s in red.death_spots] == [(240, g.players[7].player)]
    assert (blue.death_spots, red.kill_spots) == ([], [])


def test_towers_taken_by_lane_and_tier(tmp_path: Path) -> None:
    towers = [("red", "blue-turret-bot-1", 600), ("blue", "red-turret-top-1", 700)]
    towers += [("blue", "red-turret-nexus-1", 1500)]
    blue, red = parse_feed(_feed(tmp_path, towers=towers))[0].teams
    assert blue.towers == ["top1:700"]
    assert red.towers == ["bot1:600"]


def test_a_turret_reported_twice_counts_once(tmp_path: Path) -> None:
    towers = [("red", "blue-turret-bot-1", 600), ("red", "blue-turret-bot-1", 601)]
    _, red = parse_feed(_feed(tmp_path, towers=towers))[0].teams
    assert red.towers == ["bot1:600"]


def test_plates_by_lane_and_kill_assists(tmp_path: Path) -> None:
    plates = [("blue", "top", 300), ("blue", "bot", 400), ("red", "mid", 500)]
    g = parse_feed(_feed(tmp_path, plates=plates, kills=[("blue", 240)]))[0]
    blue, red = g.teams
    assert (blue.plates, red.plates) == (["top:300", "bot:400"], ["mid:500"])
    assert blue.kill_spots[0].assists == [g.players[2].player]


def test_a_plate_with_a_player_named_counts_like_one_without(tmp_path: Path) -> None:
    path = _feed(tmp_path, plates=[("blue", "top", 300)], player_plates=[("blue", "top", 300)])
    g = parse_feed(path)[0]
    blue, red = g.teams
    assert (blue.plates, red.plates) == (["top:300", "top:300"], [])
    taken = [(x.team, x.player) for x in g.takes if x.kind == "plate"]
    assert sorted(taken, key=str) == [(blue.team, g.players[1].player), (blue.team, None)]


def test_an_undone_player_plate_does_not_count(tmp_path: Path) -> None:
    path = _feed(tmp_path, player_plates=[("blue", "top", 300), ("blue", "bot", 400)])
    lines = [json.loads(x) for x in zstd.open(path, "rt").read().splitlines()]
    kind = "player-completed-destroyTurretPlateBot"
    done = next(e for line in lines for e in line["events"] if e["type"] == kind)
    lines[-1]["events"].append(
        done | {"id": "undo", "type": kind.replace("-", "-!", 1), "action": "!completed"}
    )
    with zstd.open(path, "wt") as out:
        out.writelines(json.dumps(line) + "\n" for line in lines)
    assert parse_feed(path)[0].teams[0].plates == ["top:300"]


def test_gold_at_10_from_net_worth(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path))[0]
    assert g.players[0].gold_10 == 500 + 300 * 10


def test_merge_into_keeps_missing_fields_and_adds_new_list_items() -> None:
    full = {"id": "g1", "clock": 10, "teams": [{"id": "t1", "kills": 0, "side": "blue"}]}
    partial = {"id": "g1", "teams": [{"id": "t1", "kills": 2}, {"id": "t2", "kills": 1}]}
    merge(full, partial)
    assert full == {
        "id": "g1",
        "clock": 10,
        "teams": [{"id": "t1", "kills": 2, "side": "blue"}, {"id": "t2", "kills": 1}],
    }


def test_partial_position_delta_samples_merged_y(tmp_path: Path) -> None:
    path = _feed(tmp_path)
    lines = [json.loads(x) for x in zstd.open(path, "rt").read().splitlines()]
    event = next(
        event
        for line in lines
        for event in line["events"]
        if not event.get("includesFullState") and (event.get("seriesState") or {}).get("games")
    )
    state = event["seriesState"]["games"][0]
    player = state["teams"][0]["players"][0]
    player_id = player["id"]
    t = state["clock"]["currentSeconds"]
    x = player["position"]["x"] + 1
    y = player["position"]["y"]
    player["position"] = {"x": x}
    with zstd.open(path, "wt") as out:
        out.writelines(json.dumps(line) + "\n" for line in lines)

    samples = parse_feed(path)[0].positions[player_id]

    assert next(sample for sample in samples if sample[0] == t) == (t, x, y)
