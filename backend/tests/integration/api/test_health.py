from typing import TYPE_CHECKING

import pytest

from support.client import client_of, live_of
from support.world import A5, B5, Side, World, two_team_league

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from conftest import Save


@pytest.fixture(scope="module")
def client(save: Save) -> TestClient:
    return client_of(save(two_team_league()))


def test_same_answer_any_host(client: TestClient) -> None:
    assert client.get("/api/health").json()["status"] == "ok"


def test_health_carries_counts_and_never_a_date(client: TestClient) -> None:
    assert client.get("/api/health").json() == {
        "status": "ok",
        "data_cut": "LEC - Spring 2026",
        "teams": 2,
        "played": 24,
    }


def test_a_database_without_games_says_no_data(save: Save) -> None:
    health = client_of(save(World())).get("/api/health").json()
    assert (health["status"], health["played"]) == ("no_data", 0)


def test_health_counts_only_scoutable_teams(save: Save) -> None:
    world = World(names={"inactive": "Inactive", "hidden": "Hidden"}, untracked={"hidden"})
    world.game(Side("alpha", A5), Side("beta", B5))
    world.game(Side("beta", B5), Side("hidden", A5))
    world.game(Side("alpha", A5), Side("beta", B5))
    client = client_of(save(world))
    teams = client.get("/api/teams").json()
    assert {t["slug"]: (t["games"], t["season"]) for t in teams} == {
        "alpha": (2, 2026),
        "beta": (3, 2026),
    }
    assert client.get("/api/health").json()["teams"] == 2


def test_health_counts_no_teams_when_only_inactive_names_exist(save: Save) -> None:
    client = client_of(save(World(names={"inactive": "Inactive"})))
    assert client.get("/api/teams").json() == []
    health = client.get("/api/health").json()
    assert (health["status"], health["teams"]) == ("no_data", 0)


def test_the_catalog_and_counters_are_read_before_any_request(client: TestClient) -> None:
    data = live_of(client).current
    assert {"teams", "champions", "slugs"} <= data.catalog.__dict__.keys()
    assert "_presence" in data.counters.__dict__
