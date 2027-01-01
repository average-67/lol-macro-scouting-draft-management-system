import json
from compression import zstd
from typing import TYPE_CHECKING

import pytest

from fake_files import FakeFeed, FakeMatch, FakeTeam, day
from grid_loader.read.feed import events as feeds
from grid_loader.read.feed.events import GameFeed, merge

if TYPE_CHECKING:
    from pathlib import Path

    from grid_loader.read.models import Json

MATCH = FakeMatch("m1", FakeTeam("10", "Blue"), FakeTeam("20", "Red"), day(3, 1))


def _written(folder: Path, events: list[Json]) -> Path:
    path = folder / "feed.jsonl.zst"
    with zstd.open(path, "wt") as out:
        out.writelines(json.dumps({"events": [event]}) + "\n" for event in events)
    return path


def _kill(kind: str = "player-killed-player") -> Json:
    return {
        "type": kind,
        "actor": {"type": "player", "id": "10-2", "state": {"teamId": "10"}},
        "target": {"id": "20-2", "state": {"teamId": "20"}},
    }


def test_a_feed_gives_every_game_with_its_events(tmp_path: Path) -> None:
    events = FakeFeed(MATCH, 1).write() + FakeFeed(MATCH, 2).write()
    games, last_state = feeds.read(_written(tmp_path, events))
    assert list(games) == [MATCH.game_id(1), MATCH.game_id(2)]
    game = games[MATCH.game_id(1)]
    assert [(k.t, k.killer, k.victim, k.helpers) for k in game.kills] == [
        (300, "10-2", "20-2", ["10-1"])
    ]
    assert game.respawns == {(300, "20-2"): 12}
    assert [press.t for press in game.ultimates] == [420, 430, 500]
    assert last_state["games"][0]["id"] == MATCH.game_id(2)


def test_a_game_grid_took_back_is_left_out(tmp_path: Path) -> None:
    taken_back = {"type": "series-!started-game", "target": {"id": MATCH.game_id(1)}}
    events = [*FakeFeed(MATCH, 1).write(), taken_back, *FakeFeed(MATCH, 2).write()]
    games, _ = feeds.read(_written(tmp_path, events))
    assert list(games) == [MATCH.game_id(2)]


@pytest.mark.parametrize(
    "correction", [_kill("player-!killed-player"), _kill() | {"action": "!killed"}]
)
def test_an_event_grid_took_back_does_not_count(correction: Json) -> None:
    game = GameFeed()
    game.clock = 300
    game.apply(_kill() | {"action": "killed"})
    game.clock = 302
    game.apply(correction)
    assert game.kills == []


def test_a_state_names_only_what_changed() -> None:
    known = {"id": 1, "teams": [{"id": "a", "kills": 1, "side": "blue"}], "inventory": {"old": 1}}
    merge(known, {"teams": [{"id": "a", "kills": 2}, {"id": "b"}], "inventory": {"new": 1}})
    assert known == {
        "id": 1,
        "teams": [{"id": "a", "kills": 2, "side": "blue"}, {"id": "b"}],
        "inventory": {"old": 1},
    }


def test_a_buff_ends_with_its_own_end() -> None:
    game = GameFeed()
    for clock, verb, player in ((100, "acquired", "a"), (100, "acquired", "b"), (150, "lost", "a")):
        game.clock = clock
        event = {"actor": {"id": player}, "target": {"id": "baron"}}
        game.apply(event | {"type": f"player-{verb}-statusEffect"})
    assert [(b.player, b.t, b.until) for b in game.buffs] == [("a", 100, 150), ("b", 100, None)]
