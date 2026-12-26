from dataclasses import replace
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from support.grid import exported_app, two_team_league

if TYPE_CHECKING:
    from pathlib import Path


@pytest.fixture
def client(tmp_path: Path) -> TestClient:
    page = tmp_path / "web"
    page.mkdir()
    (page / "index.html").write_text("<html><body>app</body></html>")
    (page / "assets").mkdir()
    (page / "assets/app-1a2b.js").write_text("1")
    settings = exported_app(two_team_league(tmp_path))
    return TestClient(create_app(replace(settings, web_dir=page)))


def test_web_app_served_at_root(client: TestClient) -> None:
    r = client.get("/")
    assert r.status_code == 200
    assert "<html" in r.text.lower()


def test_api_wins_over_static(client: TestClient) -> None:
    assert client.get("/api/health").json()["status"] == "ok"


def test_no_web_app_without_a_build(tmp_path: Path) -> None:
    settings = exported_app(two_team_league(tmp_path))
    assert TestClient(create_app(replace(settings, web_dir=None))).get("/").status_code == 404


def test_a_deep_link_gets_the_app(client: TestClient) -> None:
    r = client.get("/teams/cloud9/draft")
    assert r.status_code == 200
    assert "app" in r.text


def test_unknown_api_paths_and_missing_files_stay_404(client: TestClient) -> None:
    assert client.get("/api/nothing-here").status_code == 404
    assert client.get("/assets/missing.js").status_code == 404


def test_built_files_are_kept_by_the_browser_and_the_page_is_not(client: TestClient) -> None:
    assert client.get("/assets/app-1a2b.js").headers["cache-control"].endswith("immutable")
    assert "cache-control" not in client.get("/").headers
    assert "cache-control" not in client.get("/assets/missing.js").headers
