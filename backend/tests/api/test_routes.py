from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from lol_draft.engine.tables import Tables
from support.grid import FakeGrid, FakeTeam, game, tables_of

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)
FORBIDDEN_KEYS = {"game", "series", "game_id", "series_id"}


@pytest.fixture(scope="module")
def world(tmp_path_factory: pytest.TempPathFactory) -> tuple[TestClient, Tables]:
    a, b = FakeTeam.of("Alpha Esports"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path_factory.mktemp("api"))
    for i in range(12):
        grid.add(
            "LEC - Spring 2026",
            START + timedelta(days=i),
            game(a, b, A5, B5, winner="blue" if i % 3 else "red"),
            game(b, a, B5, A5),
        )
    t = tables_of(grid)
    return TestClient(create_app(t)), t


def walk(value: Any) -> Iterator[tuple[str | None, Any]]:
    if isinstance(value, dict):
        for k, v in value.items():
            yield k, v
            yield from walk(v)
    elif isinstance(value, list):
        for v in value:
            yield None, v
            yield from walk(v)


def series_body(first: str = "alpha-esports") -> dict[str, Any]:
    return {
        "teams": ["alpha-esports", "beta"],
        "best_of": 3,
        "game1_holder": "alpha-esports",
        "games": [
            {
                "blue": "alpha-esports",
                "red": "beta",
                "first_pick": first,
                "actions": [{"kind": "ban", "team": first, "champion": "Zed"}],
            }
        ],
    }


GETS = [
    "/api/health",
    "/api/teams",
    "/api/champions",
    "/api/strength?team=alpha-esports&opponent=beta",
    "/api/report/alpha-esports?opponent=beta",
    "/api/report/beta",
    "/api/macro/alpha-esports",
    "/api/series?team=alpha-esports",
    "/api/draft/win-gate",
    "/api/benchmark",
]


def test_every_route_answers_without_ids(world: tuple[TestClient, Tables]) -> None:
    client, t = world
    ids = {*t.games["game"].to_list(), *t.games["series"].to_list(), *t.names["team"].to_list()}
    ids |= set(t.players["player"].to_list())
    answers = [client.get(url) for url in GETS]
    answers += [
        client.post("/api/draft/board", json=series_body()),
        client.post("/api/series/ledger", json=series_body()),
    ]
    for r in answers:
        assert r.status_code == 200, (r.url, r.text)
        for key, value in walk(r.json()):
            assert key not in FORBIDDEN_KEYS, (r.url, key)
            assert not (isinstance(value, str) and value in ids), (r.url, key, value)
            assert not (isinstance(key, str) and key.split(":")[0] in ids), (r.url, key)


def test_series_keys_and_board_slugs(world: tuple[TestClient, Tables]) -> None:
    client, _ = world
    past = client.get("/api/series?team=alpha-esports").json()
    assert past[0]["key"] == "2026-03-12-alpha-esports-beta"  # latest first
    assert past[-1]["key"] == "2026-03-01-alpha-esports-beta"
    assert len(past[0]["games"]) == 2
    board = client.post("/api/draft/board", json=series_body()).json()
    assert board["state"]["next_team"] == "beta"
    assert set(board["rosters"]) == {"alpha-esports", "beta"}


def test_unknown_team_is_404(world: tuple[TestClient, Tables]) -> None:
    client, _ = world
    assert client.get("/api/macro/nobody").status_code == 404
    assert client.get("/api/strength?team=nobody&opponent=beta").status_code == 404
    body = series_body()
    body["teams"] = ["nobody", "beta"]
    assert client.post("/api/draft/board", json=body).status_code == 404


def test_rule_error_is_422_with_code(world: tuple[TestClient, Tables]) -> None:
    client, _ = world
    r = client.post(
        "/api/draft/board",
        json=series_body(first="beta")
        | {
            "games": [
                {
                    "blue": "alpha-esports",
                    "red": "beta",
                    "first_pick": "beta",
                    "actions": [{"kind": "ban", "team": "alpha-esports", "champion": "Zed"}],
                }
            ]
        },
    )
    assert r.status_code == 422
    assert r.json()["code"] == "out_of_turn"


def test_rule_error_names_teams_by_slug(world: tuple[TestClient, Tables]) -> None:
    client, t = world
    body = series_body(first="beta")
    body["games"][0]["actions"] = [{"kind": "ban", "team": "alpha-esports", "champion": "Zed"}]
    message = client.post("/api/draft/board", json=body).json()["message"]
    assert "beta" in message
    assert not any(team in message for team in t.names["team"].to_list())


def test_report_before_any_game_is_404(world: tuple[TestClient, Tables]) -> None:
    _, t = world
    early = TestClient(create_app(t, now=START))
    assert early.get("/api/report/beta").status_code == 404
