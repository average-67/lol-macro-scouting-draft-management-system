# One scope per answer: every team route answers in the window /filters names, echoes it, and
# every value /filters lists for that window answers 200.

from typing import Any

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import contract, create_app
from lol_draft.schemas.enums import MapKind, MapPhase
from support.grid import exported_app, two_team_league

A, B = "alpha-esports", "beta"
ROUTES = [
    "players",
    "habits",
    "objectives",
    "economy",
    *(f"maps/{k}" for k in MapKind),
    f"matchup?opponent={B}",
    f"sheet?opponent={B}",
]


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    grid = two_team_league(tmp_path_factory.mktemp("scope"))
    return TestClient(create_app(exported_app(grid)))


def _get(client: TestClient, route: str, **params: Any) -> Any:
    path, _, query = route.partition("?")
    extra = dict(pair.split("=") for pair in query.split("&") if pair)
    return client.get(f"/api/teams/{A}/{path}", params=extra | params)


@pytest.mark.parametrize("route", ROUTES)
def test_every_route_defaults_to_the_meta_window_and_echoes_it(
    client: TestClient, route: str
) -> None:
    meta = client.get(f"/api/teams/{A}/filters").json()["meta"]
    r = _get(client, route)
    assert r.status_code == 200, r.text
    scope = r.json()["scope"]
    assert (scope["window"], scope["played"]) == (meta["value"], meta["played"])
    assert (scope["side"], scope["game_number"]) == (None, None)
    assert scope["opponent"] == (B if "opponent" in route else None)
    assert _get(client, route, window="all").json()["scope"]["window"] == "all"


def test_filters_echo_the_window_they_count(client: TestClient) -> None:
    body = client.get(f"/api/teams/{A}/filters").json()
    scope = body["scope"]
    assert (scope["window"], scope["played"]) == (body["meta"]["value"], body["meta"]["played"])
    scope = client.get(f"/api/teams/{A}/filters", params={"window": "all"}).json()["scope"]
    assert (scope["window"], scope["played"]) == ("all", 24)
    missing = client.get(f"/api/teams/{A}/filters", params={"window": "nowhere"})
    assert (missing.status_code, missing.json()["code"]) == (404, "window_not_found")


@pytest.mark.parametrize("window", ["all", "2026", "patches-16.1-16.1"])
def test_every_listed_opponent_answers(client: TestClient, window: str) -> None:
    body = client.get(f"/api/teams/{A}/filters", params={"window": window}).json()
    assert body["opponents"] == [{"team": B, "played": 24}]
    for o in body["opponents"]:
        for route in ("matchup", "sheet"):
            r = _get(client, route, window=window, opponent=o["team"])
            assert r.status_code == 200, (route, r.text)
        bans = _get(client, "matchup", window=window, opponent=o["team"]).json()
        assert bans["our_bans"]


def test_a_last_window_lists_opponents_and_answers_them(client: TestClient) -> None:
    body = client.get(f"/api/teams/{A}/filters", params={"window": "last-10"}).json()
    assert body["opponents"] == [{"team": B, "played": 10}]
    for route in ("matchup", "sheet"):
        r = _get(client, route, window="last-10", opponent=B)
        assert r.status_code == 200, r.text
    head = _get(client, "matchup", window="last-10", opponent=B).json()["head_to_head"]
    assert head["games"]["n"] == 10


def test_the_team_itself_is_refused_with_its_window(client: TestClient) -> None:
    r = _get(client, "matchup", opponent=A, window="all")
    assert r.json() == {
        "code": "invalid_opponent",
        "params": {"team": A, "window": "all", "reason": "same_team"},
    }


@pytest.mark.parametrize("window", [None, "all", "last-10"])
def test_every_listed_side_and_game_answers_and_the_rest_do_not(
    client: TestClient, window: str | None
) -> None:
    params = {"window": window} if window else {}
    body = client.get(f"/api/teams/{A}/filters", params=params).json()
    numbers = {g["value"]: g["played"] for g in body["slices"]}
    for route in ("players", "habits"):
        for s in body["sides"]:
            r = _get(client, route, side=s["value"], **params)
            assert r.status_code == 200, r.text
        for k in range(1, 6):
            r = _get(client, route, game_number=k, **params)
            assert r.status_code == (200 if k in numbers else 404), (route, k, r.text)
            if k not in numbers:
                assert r.json()["params"]["game_number"] == k
    habits = _get(client, "habits", **params).json()
    for s in body["sides"]:
        assert _get(client, "habits", side=s["value"], **params).json()["games"] == s["played"]
    for route in ("objectives", "economy"):
        for s in body["sides"]:
            assert _get(client, route, side=s["value"], **params).status_code == 200
    assert sum(s["played"] for s in body["sides"]) == habits["games"]


def test_the_filters_count_both_sides_and_two_games_of_the_series(client: TestClient) -> None:
    body = client.get(f"/api/teams/{A}/filters", params={"window": "all"}).json()
    assert body["sides"] == [{"value": "blue", "played": 12}, {"value": "red", "played": 12}]
    assert body["slices"] == [{"value": 1, "played": 12}, {"value": 2, "played": 12}]


@pytest.mark.parametrize("kind", list(MapKind))
def test_every_map_phase_answers_with_its_own_cells(client: TestClient, kind: MapKind) -> None:
    whole = _get(client, f"maps/{kind}").json()
    assert [p["phase"] for p in whole["phases"]] == list(MapPhase)
    assert [(p["from_s"], p["to_s"]) for p in whole["phases"]] == [
        (0, 840),
        (840, 1500),
        (1500, None),
    ]
    minutes = [m["minute"] for m in whole["minutes"]]
    assert minutes == sorted(minutes)
    for p in whole["phases"]:
        r = _get(client, f"maps/{kind}", phase=p["phase"])
        assert r.status_code == 200, r.text  # also with no cell kept
        assert len(r.json()["team"]["rows"]) == p["cells_kept"]
        assert r.json()["phases"] == whole["phases"]
    bad = _get(client, f"maps/{kind}", phase="early")
    assert (bad.status_code, bad.json()["code"]) == (422, "invalid_request")


def test_every_team_answer_declares_its_scope() -> None:
    doc = contract()
    schemas = doc["components"]["schemas"]
    for path, item in doc["paths"].items():
        if not path.startswith("/api/teams/{team}/") or path.endswith(("/forecast", "/replay")):
            continue
        ref = item["get"]["responses"]["200"]["content"]["application/json"]["schema"]["$ref"]
        assert "scope" in schemas[ref.rsplit("/", 1)[-1]]["properties"], path


def test_the_filters_list_players_champions_and_roles_that_cut_the_rows(client: TestClient) -> None:
    body = client.get(f"/api/teams/{A}/filters", params={"window": "all"}).json()
    assert body["players"]
    assert body["champions"]
    assert body["roles"]
    assert all(v["played"] >= 2 for k in ("players", "champions", "roles") for v in body[k])
    who = body["players"][0]["value"]
    cut = _get(client, "players", player=who, window="all").json()
    assert [p["name"] for p in cut["players"] + cut["also_played"]] == [who]
    champ = body["champions"][0]["value"]
    by_champ = _get(client, "players", champion=champ, window="all").json()
    assert all(
        [c["champion"] for c in p["champions"]] == [champ]
        for p in by_champ["players"] + by_champ["also_played"]
    )
    role = body["roles"][0]["value"]
    econ = _get(client, "economy", role=role, window="all").json()
    assert {r["role"] for r in econ["roles"] + econ["players"]} <= {role}
    for field in ("gd15", "gold", "closes_when_ahead", "outer_plates"):
        assert econ[field] is None
    whole = _get(client, "economy", window="all").json()
    assert whole["gd15"] is not None
    assert whole["closes_when_ahead"] is not None
    for cut in ({"player": who}, {"role": role}, {"champion": champ}):
        page = _get(client, "players", window="all", **cut).json()
        assert (page["kept"], page["event"], page["stale"]) == (None, None, None)
    assert _get(client, "players", window="all").json()["event"]
    assert _get(client, "players", player="nobody", window="all").json()["players"] == []
