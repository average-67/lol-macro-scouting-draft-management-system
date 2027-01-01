from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

import pytest

from support.client import client_of
from support.world import A5, B5, Side, World, served_evaluation

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from conftest import Save

KEY = "2026-01-10-c9-tl"
URL = f"/api/teams/c9/matches/{KEY}"


@pytest.fixture(scope="module")
def client(save: Save) -> TestClient:
    db = World(evaluation=served_evaluation())
    takes = [("dragon", 400, None, "ocean"), ("tower", 800, "mid"), ("plate", 500, "mid1")]
    db.game(Side("c9", A5, takes=takes, lead={5: 300, 6: -20}), Side("tl", B5), series="one")
    db.game(Side("tl", B5), Side("c9", A5), series="one", number=2, detail=False)
    db.kills = [
        {"game": 1, "t": 300, "team": "c9", "killer": None, "victim": "tl-top"}
        | {"assisters": [], "x": 0.512, "y": 0.999, "lane": "mid"}
    ]
    db.movement = [
        {"game": 1, "team": "tl", "player": "tl-top", "t": t, "x": 0.21, "y": 1.2} for t in (0, 15)
    ]
    soon = datetime.now(UTC) + timedelta(days=9)
    match = {"league": "LEC", "team_1_name": "One", "team_2_name": "Two", "best_of": 3}
    db.planned = [
        match | {"started_at": soon, "team_1": "c9", "team_2": "elsewhere"},
        match | {"started_at": soon, "team_1": "nobody", "team_2": "elsewhere"},
        match | {"started_at": datetime(2026, 1, 1, tzinfo=UTC), "team_1": "c9", "team_2": "tl"},
    ]
    return client_of(save(db))


def test_a_game_shows_its_score_gold_objectives_and_map(client: TestClient) -> None:
    body = client.get(f"{URL}/1").json()
    assert (body["opponent"], body["side"], body["won"], body["length_s"]) == (
        "tl",
        "blue",
        True,
        1800,
    )
    assert body["kills"] == {"count": 10, "total": 20}
    assert [(s["who"], s["role"]) for s in body["seats"][:2]] == [
        ("team", "top"),
        ("team", "jungle"),
    ]
    assert body["gold"] == [{"minute": 5, "gold_lead": 300}, {"minute": 6, "gold_lead": -20}]
    assert [(t["kind"], t["lane"], t["dragon"]) for t in body["takes"]] == [
        ("dragon", None, "ocean"),
        ("tower", "mid", None),
    ]


def test_places_are_rounded_to_the_grid_and_stay_on_the_map(client: TestClient) -> None:
    body = client.get(f"{URL}/1").json()
    fight, path = body["fights"][0], body["paths"][0]
    assert (fight["killer"], fight["victim"], fight["u"], fight["v"]) == (
        None,
        "tltop",
        0.525,
        0.975,
    )
    assert (path["who"], path["name"]) == ("opponent", "tltop")
    assert path["steps"][1] == {"u": 0.225, "v": 0.975, "t": 15}


def test_a_game_without_detail_has_only_the_score(client: TestClient) -> None:
    body = client.get(f"{URL}/2").json()
    assert (body["detail"], body["side"], len(body["seats"])) == (False, "red", 10)
    assert body["gold"] == body["takes"] == body["fights"] == body["paths"] == []


def test_an_unknown_game_is_404(client: TestClient) -> None:
    r = client.get(f"{URL}/3")
    assert (r.status_code, r.json()["code"]) == (404, "no_games_in_window")
    assert client.get("/api/teams/c9/matches/nothing/1").status_code == 404


def test_planned_matches_are_ahead_and_with_a_team_of_ours(client: TestClient) -> None:
    body = client.get("/api/planned").json()
    assert [[t["slug"] for t in m["teams"]] for m in body] == [["c9", "elsewhere"]]
    assert body[0]["best_of"] == 3
