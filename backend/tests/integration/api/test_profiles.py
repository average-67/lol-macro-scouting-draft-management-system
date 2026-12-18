from dataclasses import replace
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from support.grid import exported_app, two_team_league

if TYPE_CHECKING:
    from pathlib import Path

    from lol_draft.core.settings import Settings


@pytest.fixture(scope="module")
def settings(tmp_path_factory: pytest.TempPathFactory) -> Settings:
    return exported_app(two_team_league(tmp_path_factory.mktemp("profiles")))


def test_teams_name_their_logo_and_the_host_serves_it(settings: Settings, tmp_path: Path) -> None:
    client = TestClient(create_app(replace(settings, logos_dir=tmp_path)))
    slug = client.get("/api/teams").json()[0]["slug"]
    (tmp_path / f"{slug}.png").write_bytes(b"png")
    client = TestClient(create_app(replace(settings, logos_dir=tmp_path)))
    teams = {t["slug"]: t for t in client.get("/api/teams").json()}
    assert teams[slug]["logo"] == f"/logos/{slug}.png"
    assert [t["logo"] for s, t in teams.items() if s != slug] == [None]
    assert client.get(f"/logos/{slug}.png").content == b"png"


def test_without_a_logo_folder_nothing_is_served(settings: Settings, tmp_path: Path) -> None:
    client = TestClient(create_app(replace(settings, logos_dir=tmp_path / "none")))
    assert all(t["logo"] is None for t in client.get("/api/teams").json())
    assert client.get("/logos/a.png").status_code == 404


def test_players_carry_their_source(settings: Settings, tmp_path: Path) -> None:
    client = TestClient(create_app(replace(settings, logos_dir=tmp_path)))
    body = client.get("/api/players").json()
    assert "CC BY-SA" in body["source"]
    assert not {"ru", "by"} & {p["country"] for p in body["players"].values()}
