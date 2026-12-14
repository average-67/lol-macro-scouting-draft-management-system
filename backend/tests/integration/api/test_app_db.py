# the one data path: the API over the app database alone
from dataclasses import replace
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import inspect

from lol_draft.api.app import create_app
from lol_draft.dao.build_store import known_ids
from lol_draft.dao.engine import connect
from lol_draft.export.leak.payload import Known
from lol_draft.export.leak.scan import scan
from support.grid import exported_app, two_team_league

if TYPE_CHECKING:
    from lol_draft.core.settings import Settings

A, B = "alpha-esports", "beta"
SERIES = {
    "teams": [A, B],
    "best_of": 3,
    "game1_holder": A,
    "games": [
        {
            "blue": A,
            "red": B,
            "first_pick": A,
            "actions": [{"kind": "ban", "team": A, "champion": "Zed"}],
        }
    ],
}


@pytest.fixture(scope="module")
def settings(tmp_path_factory: pytest.TempPathFactory) -> Settings:
    return exported_app(two_team_league(tmp_path_factory.mktemp("app")))


@pytest.fixture(scope="module")
def client(settings: Settings) -> TestClient:
    return TestClient(create_app(settings))


def test_the_export_holds_no_table_and_passes_the_scan(settings: Settings) -> None:
    app = connect(settings.app_db, read_only=True)
    assert not {"games", "draft", "players", "teams", "names"} & set(inspect(app).get_table_names())
    build = connect(settings.app_db.parent / "build.duckdb", read_only=True)
    assert scan(app, Known(*known_ids(build))) == []


@pytest.mark.parametrize(
    "path",
    [
        "/api/health",
        "/api/teams",
        "/api/champions",
        f"/api/teams/{A}/filters",
        f"/api/teams/{A}/matchup?opponent={B}",
        f"/api/teams/{A}/sheet?opponent={B}&window=all",
        f"/api/teams/{A}/habits?opponent={B}",
        f"/api/teams/{A}/habits?window=all",
        f"/api/teams/{A}/players?window=2026",
        f"/api/teams/{A}/objectives?window=lec-spring-2026",
        f"/api/teams/{A}/maps/kills",
        f"/api/teams/{A}/forecast?opponent={B}&gone=Zed",
        "/api/reference",
        "/api/champions/Aatrox/lane-counters",
    ],
)
def test_every_read_route_answers_from_the_app_database(client: TestClient, path: str) -> None:
    r = client.get(path)
    assert r.status_code == 200, r.text


def test_the_live_routes_answer_over_the_counters(client: TestClient) -> None:
    for path in ["/api/draft/board", "/api/draft/fearless"]:
        r = client.post(path, json=SERIES)
        assert r.status_code == 200, r.text
    assert client.post("/api/draft/board", json=SERIES).json()["options"]["options"]


@pytest.mark.parametrize(
    ("path", "code"),
    [
        ("/api/evaluation", 404),
        ("/api/strength", 404),
        ("/api/draft/win-gate", 404),
        ("/api/teams/nobody/players", 404),
        (f"/api/teams/{A}/players?window=1999", 404),
        (f"/api/teams/{A}/players?game_number=1&side=blue", 422),
    ],
)
def test_what_could_isolate_a_game_is_off(client: TestClient, path: str, code: int) -> None:
    assert client.get(path).status_code == code


def test_a_window_never_climbs_out_of_the_answers(client: TestClient) -> None:
    for window in ["../../context", "../../health", "../../../manifest", "' OR 1=1 --"]:
        assert (
            client.get(f"/api/teams/{A}/objectives", params={"window": window}).status_code == 404
        )


def test_errors_never_echo_the_input(client: TestClient) -> None:
    long = "x" * 5000
    assert long not in client.get(f"/api/teams/{long}/players").text
    action = {"kind": "ban", "team": A, "champion": long}
    body = {"teams": [A, B], "games": [{"blue": A, "red": B, "first_pick": A, "actions": [action]}]}
    r = client.post("/api/draft/board", json=body)
    assert r.status_code == 422
    assert long not in r.text
    assert client.get("/api/champions/Aatrox/lane-counters?role=bogus").status_code == 422
    assert client.get("/api/champions/Nobody/lane-counters").json()["code"] == "champion_not_found"


def test_answers_are_rate_limited(settings: Settings) -> None:
    limited = TestClient(create_app(replace(settings, rate_limit=3)))
    answers = [limited.get("/api/health") for _ in range(4)]
    assert [a.status_code for a in answers] == [200, 200, 200, 429]
    assert answers[3].json() == {"code": "rate_limited", "params": {}}


def test_forwarded_headers_are_ignored_off_vercel(settings: Settings) -> None:
    limited = TestClient(create_app(replace(settings, rate_limit=1, vercel=False)))
    first = limited.get(
        "/api/health",
        headers={"x-forwarded-for": "192.0.2.1", "x-vercel-forwarded-for": "198.51.100.1"},
    )
    second = limited.get(
        "/api/health",
        headers={"x-forwarded-for": "198.51.100.2", "x-vercel-forwarded-for": "203.0.113.1"},
    )

    assert [first.status_code, second.status_code] == [200, 429]


def test_vercel_forwarded_for_uses_the_last_hop(settings: Settings) -> None:
    limited = TestClient(create_app(replace(settings, rate_limit=1, vercel=True)))
    first = limited.get("/api/health", headers={"x-vercel-forwarded-for": "192.0.2.1, 203.0.113.8"})
    second = limited.get(
        "/api/health", headers={"x-vercel-forwarded-for": "198.51.100.2, 203.0.113.8"}
    )

    assert [first.status_code, second.status_code] == [200, 429]


def test_vercel_forwarded_for_distinct_last_hops_define_distinct_clients(
    settings: Settings,
) -> None:
    limited = TestClient(create_app(replace(settings, rate_limit=1, vercel=True)))
    first = limited.get("/api/health", headers={"x-vercel-forwarded-for": "192.0.2.1, 203.0.113.8"})
    second = limited.get(
        "/api/health", headers={"x-vercel-forwarded-for": "198.51.100.2, 203.0.113.9"}
    )

    assert [first.status_code, second.status_code] == [200, 200]


def test_rate_limit_evicts_the_oldest_client(
    settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("lol_draft.api.app.MAX_CLIENTS", 2)
    limited = TestClient(create_app(replace(settings, rate_limit=1, vercel=True)))

    def request(client: str) -> int:
        return limited.get("/api/health", headers={"x-vercel-forwarded-for": client}).status_code

    a = "192.0.2.1, 203.0.113.1"
    b = "192.0.2.2, 203.0.113.2"
    c = "192.0.2.3, 203.0.113.3"
    assert [request(a), request(b), request(a), request(c), request(a), request(b)] == [
        200,
        200,
        429,
        200,
        429,
        200,
    ]
