from typing import TYPE_CHECKING

import pytest

from support.client import client_of
from support.world import two_team_league

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from conftest import Save

A = "alpha-esports"


@pytest.fixture(scope="module")
def client(save: Save) -> TestClient:
    return client_of(save(two_team_league()))


@pytest.mark.parametrize(
    "url",
    [
        f"/api/teams/{A}/players?window={'x' * 1001}",
        f"/api/teams/{A}/matchup?opponent={'x' * 41}",
        f"/api/teams/{A}/forecast?opponent={'x' * 41}",
        f"/api/teams/{'x' * 41}/players",
        f"/api/teams/{'x' * 41}/filters",
        f"/api/champions/{'x' * 41}/lane-counters",
    ],
)
def test_bad_input_is_422_and_never_echoed(client: TestClient, url: str) -> None:
    response = client.get(url)
    assert response.status_code == 422, url
    assert response.json()["code"] == "invalid_request"
    assert "x" * 21 not in response.text


@pytest.mark.parametrize(
    "url",
    [
        "/api/teams/nope/players",
        "/api/teams/nope/filters",
        f"/api/teams/{A}/players?window=1999",
        f"/api/teams/{A}/matchup?opponent=nope",
        "/api/champions/Nobody/lane-counters",
    ],
)
def test_unknown_thing_is_404_with_a_code(client: TestClient, url: str) -> None:
    response = client.get(url)
    assert response.status_code == 404
    assert response.json()["code"].endswith("_not_found")
