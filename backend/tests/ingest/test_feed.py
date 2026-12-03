import json
from compression import zstd
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from lol_draft.ingest.align import Action, align
from lol_draft.ingest.feed import parse_feed
from support.grid import FakeGrid, FakeTeam, game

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


def test_gold_at_15_and_wards(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path, gold_15={"Alptop": 6100.0}, wards={"blue": 40}))[0]
    top = next(p for p in g.players if p.champion == "Aatrox")
    assert top.gold_15 == 6100.0
    assert sum(p.wards_cleared for p in g.players if p.team == top.team) == 40


def test_gold_at_15_missing_when_game_ends_early(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path, minutes=13.0))[0]
    assert all(p.gold_15 is None for p in g.players)


def test_early_farm_and_jungle_start(tmp_path: Path) -> None:
    g = parse_feed(_feed(tmp_path, jungle_top={"blue": True, "red": False}))[0]
    jungler = next(p for p in g.players if p.champion == "Vi")
    support = next(p for p in g.players if p.champion == "Nami")
    assert jungler.neutral_early > jungler.minions_early
    assert support.minions_early < 20
    assert jungler.jungle_pos_95 is not None
    x, y = jungler.jungle_pos_95
    assert y > x
    enemy = next(p for p in g.players if p.champion == "Sejuani")
    assert enemy.jungle_pos_95 is not None
    assert enemy.jungle_pos_95[1] < enemy.jungle_pos_95[0]


def test_reversed_pick_is_dropped(tmp_path: Path) -> None:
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
    undo = dict(first_pick, id="undo", type="team-!picked-character", action="!picked")
    lines[-1]["events"].insert(0, undo)
    with zstd.open(path, "wt") as out:
        out.writelines(json.dumps(env) + "\n" for env in lines)
    g = parse_feed(path)[0]
    picks = [s.champion for s in g.draft if s.kind == "pick"]
    assert "Aatrox" not in picks
