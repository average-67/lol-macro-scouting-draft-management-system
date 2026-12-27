from dataclasses import replace
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app, warm
from lol_draft.core.rules import EXPORT_VERSION
from lol_draft.core.settings import Settings
from lol_draft.dao import app_schema
from lol_draft.dao.build_store import write
from lol_draft.export import build as export
from support.build_db import BuildDb, Side
from support.client import client_of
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
        "played": 24,
        "export_version": str(EXPORT_VERSION),
    }


def test_app_refuses_a_stale_export(tmp_path: Path) -> None:
    app_db = tmp_path / "app.duckdb"
    write(
        {
            "manifest": [
                {"key": "version", "value": EXPORT_VERSION - 1},
                {"key": "data_cut", "value": "LEC - Spring 2026"},
                {"key": "teams", "value": 2},
                {"key": "games", "value": 24},
            ]
        },
        app_db,
        app_schema.metadata,
    )

    with pytest.raises(RuntimeError, match="lol-draft export"):
        create_app(replace(Settings.from_env(), app_db=app_db))


def test_an_export_without_games_says_no_data(tmp_path: Path) -> None:
    health = TestClient(create_app(exported_app(FakeGrid(tmp_path)))).get("/api/health").json()
    assert (health["status"], health["played"]) == ("no_data", 0)


def synthetic_client(db: BuildDb, tmp_path: Path) -> TestClient:
    build = db.write(tmp_path / "synthetic.duckdb")
    app_db = tmp_path / "app.duckdb"
    try:
        assert export.run(build, app_db).issues == ()
    finally:
        build.dispose()
    return client_of(app_db)


def test_health_counts_only_scoutable_teams(tmp_path: Path) -> None:
    db = BuildDb(names={"101": "Alpha", "102": "Beta", "103": "Inactive"})
    alpha = Side("101", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"])
    beta = Side("102", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    db.game(alpha, beta)
    db.game(beta, alpha)
    client = synthetic_client(db, tmp_path)
    teams = client.get("/api/teams").json()
    assert {team["slug"] for team in teams} == {"alpha", "beta"}
    assert {(team["games"], team["season"]) for team in teams} == {
        (2, 2026)
    }  # games name their season
    assert client.get("/api/health").json()["teams"] == 2


def test_two_teams_with_the_same_slug_are_both_listed(tmp_path: Path) -> None:
    db = BuildDb(names={"101": "Alpha", "102": "Beta", "103": "Alpha!"})
    alpha = Side("101", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"])
    beta = Side("102", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    other_alpha = Side("103", alpha.picks)
    for team in (alpha, other_alpha):
        db.game(team, beta)
        db.game(beta, team)
    client = synthetic_client(db, tmp_path)
    assert {team["slug"] for team in client.get("/api/teams").json()} == {
        "alpha",
        "alpha-2",
        "beta",
    }
    assert client.get("/api/health").json()["teams"] == 3


def test_health_counts_no_teams_when_only_inactive_names_exist(tmp_path: Path) -> None:
    client = synthetic_client(BuildDb(names={"101": "Inactive"}), tmp_path)
    assert client.get("/api/teams").json() == []
    health = client.get("/api/health").json()
    assert (health["status"], health["teams"]) == ("no_data", 0)


def test_warm_reads_the_catalog_and_counters_before_any_request(
    tmp_path_factory: pytest.TempPathFactory,
) -> None:
    app = create_app(exported_app(two_team_league(tmp_path_factory.mktemp("warm"))))
    warm(app)
    assert {"_teams", "_windows", "_aliases", "slugs"} <= app.state.catalog.__dict__.keys()
    assert "_presence" in app.state.counters.__dict__


def test_the_server_caps_the_memory_of_its_database(
    tmp_path_factory: pytest.TempPathFactory,
) -> None:
    app = create_app(exported_app(two_team_league(tmp_path_factory.mktemp("cap"))))
    with app.state.answers.engine.connect() as db:
        limit = db.exec_driver_sql("select current_setting('memory_limit')").scalar_one()
    assert limit == "244.1 MiB"  # 256 MB
