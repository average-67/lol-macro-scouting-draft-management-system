from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from lol_draft.core.rules import EXPORT_VERSION
from support.grid import FakeGrid, exported_app, two_team_league

if TYPE_CHECKING:
    from pathlib import Path


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    return TestClient(create_app(exported_app(two_team_league(tmp_path_factory.mktemp("health")))))


def test_same_answer_any_host(client: TestClient) -> None:
    assert client.get("/api/health").json()["status"] == "ok"


def test_health_carries_counts_and_the_export_version_never_a_date(client: TestClient) -> None:
    health = client.get("/api/health").json()
    assert health == {
        "status": "ok",
        "data_cut": "LEC - Spring 2026",
        "teams": 2,
        "games": 24,
        "export_version": str(EXPORT_VERSION),
    }


def test_an_export_without_games_says_no_data(tmp_path: Path) -> None:
    health = TestClient(create_app(exported_app(FakeGrid(tmp_path)))).get("/api/health").json()
    assert (health["status"], health["games"]) == ("no_data", 0)
