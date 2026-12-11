import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from support.grid import exported_app, two_team_league

A = "alpha-esports"


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    return TestClient(create_app(exported_app(two_team_league(tmp_path_factory.mktemp("inputs")))))


@pytest.mark.parametrize(
    "url",
    [
        f"/api/teams/{A}/players?window={'x' * 101}",
        f"/api/teams/{A}/matchup?opponent={'x' * 41}",
        f"/api/teams/{A}/draft-habits?opponent={'x' * 41}",
        f"/api/teams/{A}/preview?opponent={'x' * 41}",
        f"/api/teams/{'x' * 41}/players",
        f"/api/teams/{'x' * 41}/filters",
        f"/api/champions/{'x' * 41}/lanes",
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
        "/api/champions/Nobody/lanes",
    ],
)
def test_unknown_thing_is_404_with_a_code(client: TestClient, url: str) -> None:
    response = client.get(url)
    assert response.status_code == 404
    assert response.json()["code"].endswith("_not_found")
