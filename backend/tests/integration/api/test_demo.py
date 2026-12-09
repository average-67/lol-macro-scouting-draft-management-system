from dataclasses import replace
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from lol_draft.core.settings import Settings
from support.grid import exported_app, two_team_league

if TYPE_CHECKING:
    from pathlib import Path


@pytest.fixture
def client(tmp_path: Path) -> TestClient:
    page = tmp_path / "demo"
    page.mkdir()
    (page / "index.html").write_text("<html><body>demo</body></html>")
    settings = exported_app(two_team_league(tmp_path))
    return TestClient(create_app(replace(settings, demo_dir=page)))


def test_demo_served_at_root(client: TestClient) -> None:
    r = client.get("/")
    assert r.status_code == 200
    assert "<html" in r.text.lower()


def test_api_wins_over_static(client: TestClient) -> None:
    assert client.get("/api/health").json()["status"] == "ok"


def test_no_demo_without_a_folder(tmp_path: Path) -> None:
    settings = exported_app(two_team_league(tmp_path))
    assert TestClient(create_app(replace(settings, demo_dir=None))).get("/").status_code == 404


def test_no_demo_on_vercel(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("VERCEL", raising=False)
    assert Settings.from_env().demo_dir is not None
    monkeypatch.setenv("VERCEL", "1")
    assert Settings.from_env().demo_dir is None


def test_demo_folder_does_not_depend_on_the_cwd(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("VERCEL", raising=False)
    monkeypatch.chdir(tmp_path)
    assert Settings.from_env().demo_dir is not None
