# Self-scouting is the same pages with the team chosen: every team route answers for a team with
# every window and every opponent its /filters lists (the fixture team stands in for Cloud9), and
# each answer names its window.

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from lol_draft.schemas.enums import MapKind
from support.grid import exported_app, two_team_league

A = "alpha-esports"
SOLO = [
    "players",
    "champions",
    "items",
    "habits",
    "flags",
    "objectives",
    "economy",
    "history",
    *(f"maps/{k}" for k in MapKind),
]
PAIR = ["matchup", "sheet"]


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    grid = two_team_league(tmp_path_factory.mktemp("sweep"))
    return TestClient(create_app(exported_app(grid)))


def test_every_route_answers_for_every_listed_window_and_opponent(client: TestClient) -> None:
    base = f"/api/teams/{A}"
    windows = client.get(f"{base}/filters").json()
    keys = {w["value"] for w in (*windows["seasons"], *windows["events"])} | {"all"}
    seen = 0
    for window in sorted(keys):
        listed = client.get(f"{base}/filters", params={"window": window}).json()
        assert listed["window"]["key"] == window
        for route in SOLO:
            r = client.get(f"{base}/{route}", params={"window": window})
            assert r.status_code == 200, (route, window, r.text)
            assert r.json()["window"]["key"] == window
            assert r.json()["window"]["kind"] in {"all", "season", "event"}
        for opponent in listed["opponents"]:
            for route in PAIR:
                params = {"window": window, "opponent": opponent["value"]}
                r = client.get(f"{base}/{route}", params=params)
                assert r.status_code == 200, (route, window, opponent, r.text)
                seen += 1
    assert seen


def test_window_names_season_and_event(client: TestClient) -> None:
    base = f"/api/teams/{A}/habits"
    assert client.get(base, params={"window": "2026"}).json()["window"] == {
        "key": "2026",
        "kind": "season",
        "season": "2026",
        "event": None,
        "patches": [],
    }
    event = client.get(base, params={"window": "lec-spring-2026"}).json()["window"]
    assert (event["kind"], event["event"], event["season"]) == ("event", "LEC - Spring 2026", None)


# the fixture games are all in March 2026, inside the months the placements were undercounted
def test_a_ward_map_in_the_undercounted_months_is_no_data(client: TestClient) -> None:
    base = f"/api/teams/{A}/maps"
    assert client.get(f"{base}/wards", params={"window": "all"}).json()["no_data"] is True
    assert client.get(f"{base}/kills", params={"window": "all"}).json()["no_data"] is False


def test_forecast_answers_for_every_listed_opponent(client: TestClient) -> None:
    for o in client.get(f"/api/teams/{A}/filters").json()["opponents"]:
        r = client.get(f"/api/teams/{A}/forecast", params={"opponent": o["value"]})
        assert r.status_code == 200, r.text
