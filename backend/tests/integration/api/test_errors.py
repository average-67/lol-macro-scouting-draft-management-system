from dataclasses import replace
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from lol_draft.core.errors import CLIP
from support.grid import exported_app, two_team_league

if TYPE_CHECKING:
    from fastapi import FastAPI

    from lol_draft.core.settings import Settings


GATE = "pw"


@pytest.fixture(scope="module")
def settings(tmp_path_factory: pytest.TempPathFactory) -> Settings:
    return exported_app(two_team_league(tmp_path_factory.mktemp("errors")))


@pytest.fixture(scope="module")
def app(settings: Settings, tmp_path_factory: pytest.TempPathFactory) -> FastAPI:
    demo = tmp_path_factory.mktemp("demo")
    (demo / "index.html").write_text("<html></html>")
    return create_app(replace(settings, demo_dir=demo))


@pytest.fixture(scope="module")
def client(app: FastAPI) -> TestClient:
    return TestClient(app)


def test_unknown_team_is_code(client: TestClient) -> None:
    r = client.get("/api/teams/nope/filters")
    assert r.status_code == 404
    assert r.json() == {"code": "team_not_found", "params": {"team": "nope"}}


def test_validation_error_is_code(client: TestClient) -> None:
    r = client.get("/api/champions/Aatrox/lanes", params={"role": "bogus"})
    assert r.status_code == 422
    assert r.json() == {
        "code": "invalid_request",
        "params": {"field": "query.role", "reason": "enum"},
    }


def test_an_unknown_field_in_a_draft_body_is_invalid(client: TestClient) -> None:
    body = {"teams": ["alpha-esports", "beta"], "games": [], "extra": 1}
    r = client.post("/api/draft/ledger", json=body)
    assert r.status_code == 422
    assert r.json()["code"] == "invalid_request"


def test_validation_errors_truncate_long_field_paths(client: TestClient) -> None:
    field = "x" * 5000
    response = client.post("/api/draft/board", json={"teams": ["alpha-esports", "beta"], field: 1})

    path = response.json()["params"]["field"]
    assert response.status_code == 422
    assert len(path) == CLIP
    assert path == f"body.{field}"[:CLIP]
    assert field not in response.text


def test_plain_options_returns_a_structured_method_error(client: TestClient) -> None:
    response = client.options("/api/health")

    assert response.status_code == 405
    assert response.json() == {
        "code": "method_not_allowed",
        "params": {"method": "OPTIONS", "path": "/api/health"},
    }


def test_game1_holder_must_be_one_of_the_request_teams(client: TestClient) -> None:
    body = {"teams": ["alpha-esports", "beta"], "game1_holder": "nobody", "games": []}

    r = client.post("/api/draft/board", json=body)

    assert (r.status_code, r.json()) == (
        422,
        {
            "code": "invalid_request",
            "params": {"field": "body.game1_holder", "reason": "value_error"},
        },
    )


def test_draft_input_lists_are_bounded_by_game_and_action_counts(client: TestClient) -> None:
    game = {"blue": "alpha-esports", "red": "beta", "first_pick": "alpha-esports"}
    action = {"kind": "ban", "team": "alpha-esports", "champion": "Zed"}
    bodies = [
        {"teams": ["alpha-esports", "beta"], "games": [game] * 6},
        {
            "teams": ["alpha-esports", "beta"],
            "games": [game | {"actions": [action] * 21}],
        },
    ]

    for body in bodies:
        response = client.post("/api/draft/board", json=body)
        assert response.status_code == 422
        assert response.json()["code"] == "invalid_request"
        assert response.json()["params"]["reason"] == "too_long"


def test_request_body_size_is_capped_for_declared_and_streamed_bodies(client: TestClient) -> None:
    bodies = [b"x" * 65_537, (b"x" * 1024 for _ in range(65))]

    for body in bodies:
        response = client.post(
            "/api/draft/board", content=body, headers={"content-type": "application/json"}
        )
        assert response.status_code == 413, response.text
        assert response.json() == {
            "code": "invalid_request",
            "params": {"max_bytes": 65_536},
        }


def test_game_number_and_side_together(client: TestClient) -> None:
    r = client.get("/api/teams/alpha-esports/players", params={"game_number": 1, "side": "red"})
    assert r.status_code == 422
    assert r.json() == {"code": "invalid_request", "params": {"reason": "game_number_and_side"}}


def test_draft_rule_is_code_with_slug_params(client: TestClient) -> None:
    action = {"kind": "ban", "team": "alpha-esports", "champion": "Zed"}
    game = {"blue": "alpha-esports", "red": "beta", "first_pick": "beta", "actions": [action]}
    body = {
        "teams": ["alpha-esports", "beta"],
        "best_of": 3,
        "game1_holder": "beta",
        "games": [game],
    }
    r = client.post("/api/draft/board", json=body)
    assert r.status_code == 422
    assert r.json() == {
        "code": "wrong_turn",
        "params": {"step": 1, "kind": "ban", "team": "beta"},
    }


def test_unknown_api_path_is_json_even_with_the_demo(client: TestClient) -> None:
    r = client.get("/api/nowhere/at/all")
    assert r.status_code == 404
    assert r.json() == {"code": "not_found", "params": {"path": "/api/nowhere/at/all"}}
    assert client.get("/").status_code == 200


def test_password_gate_is_code(settings: Settings) -> None:
    gated = create_app(replace(settings, password=GATE))
    r = TestClient(gated).get("/api/teams")
    assert r.status_code == 401
    assert r.json() == {"code": "unauthorized", "params": {}}
    assert "WWW-Authenticate" in r.headers


def test_spec_has_no_default_validation_schema(app: FastAPI) -> None:
    schemas = app.openapi()["components"]["schemas"]
    assert "HTTPValidationError" not in schemas
    assert "ErrorOut" in schemas
    for path in app.openapi()["paths"].values():
        for op in path.values():
            assert {"404", "422"} <= set(op["responses"])


def test_wrong_method_on_a_known_path_is_405(client: TestClient) -> None:
    r = client.post("/api/health")
    assert r.status_code == 405
    assert r.json() == {
        "code": "method_not_allowed",
        "params": {"method": "POST", "path": "/api/health"},
    }


def test_get_on_a_post_only_path_is_405(client: TestClient) -> None:
    r = client.get("/api/draft/board")
    assert r.status_code == 405
    assert r.json() == {
        "code": "method_not_allowed",
        "params": {"method": "GET", "path": "/api/draft/board"},
    }


def test_routes_apply_the_request_policy(client: TestClient) -> None:
    same = client.get("/api/teams/alpha-esports/preview", params={"opponent": "alpha-esports"})
    assert (same.status_code, same.json()["code"]) == (422, "invalid_opponent")
    window = client.get("/api/teams/alpha-esports/jungle", params={"window": "nope"})
    assert (window.status_code, window.json()["code"]) == (404, "window_not_found")


def test_jungle_takes_no_opponent(app: FastAPI) -> None:
    jungle = app.openapi()["paths"]["/api/teams/{team}/jungle"]["get"]
    assert "opponent" not in [p["name"] for p in jungle["parameters"]]
