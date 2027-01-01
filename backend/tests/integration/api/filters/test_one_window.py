from typing import TYPE_CHECKING, Any

import pytest

from lol_draft.api.app import contract
from lol_draft.schemas.enums import MapKind, MapPhase
from support.client import client_of
from support.world import two_team_league

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from conftest import Save

A, B = "alpha-esports", "beta"
DETAIL_ROUTES = ["objectives", "economy", *(f"maps/{k}" for k in MapKind)]
ROUTES = [
    "players",
    "habits",
    f"matchup?opponent={B}",
    f"sheet?opponent={B}",
    f"lines?opponent={B}",
]


@pytest.fixture(scope="module")
def client(save: Save) -> TestClient:
    return client_of(save(two_team_league()))


def _get(client: TestClient, route: str, **params: Any) -> Any:
    path, _, query = route.partition("?")
    extra = dict(pair.split("=") for pair in query.split("&") if pair)
    return client.get(f"/api/teams/{A}/{path}", params=extra | params)


@pytest.mark.parametrize("route", [*DETAIL_ROUTES, *ROUTES])
def test_every_route_defaults_to_every_game(client: TestClient, route: str) -> None:
    whole = client.get(f"/api/teams/{A}/filters").json()
    body = _get(client, route).json()
    assert (body["window"], body["games"]) == (whole["window"], whole["games"])
    assert body["window"] == {"key": "all", "seasons": [], "events": [], "patches": []}


@pytest.mark.parametrize("route", [*DETAIL_ROUTES, *ROUTES])
def test_seasons_and_events_are_asked_together(client: TestClient, route: str) -> None:
    values = client.get(f"/api/teams/{A}/filters").json()
    every = [v["value"] for v in values["seasons"] + values["events"]]
    body = _get(client, route, window=",".join(every)).json()
    assert body["games"] == values["games"]
    assert body["window"]["seasons"] == [v["value"] for v in values["seasons"]]
    assert len(body["window"]["events"]) == len(values["events"])


def test_a_side_and_a_game_of_the_series_narrow_together(client: TestClient) -> None:
    def games(**cut: Any) -> int:
        r = _get(client, "habits", **cut)
        return r.json()["record"]["games"]["total"] if r.status_code == 200 else 0

    both = [games(side=side, game_number=1) for side in ("blue", "red")]
    assert sum(both) == games(game_number=1) > 0


def test_filters_echo_the_window_they_count(client: TestClient) -> None:
    body = client.get(f"/api/teams/{A}/filters").json()
    shown = _get(client, "players").json()
    assert (body["window"], body["games"]) == (shown["window"], shown["games"])
    whole = client.get(f"/api/teams/{A}/filters", params={"window": "all"}).json()
    assert (whole["window"]["key"], whole["games"]) == ("all", 24)
    missing = client.get(f"/api/teams/{A}/filters", params={"window": "nowhere"})
    assert (missing.status_code, missing.json()["code"]) == (404, "window_not_found")


@pytest.mark.parametrize("window", ["all", "2026", "patches-16.1-16.1"])
def test_every_listed_opponent_answers(client: TestClient, window: str) -> None:
    body = client.get(f"/api/teams/{A}/filters", params={"window": window}).json()
    assert body["opponents"] == [{"value": B, "games": 24}]
    for o in body["opponents"]:
        for route in ("matchup", "sheet"):
            r = _get(client, route, window=window, opponent=o["value"])
            assert r.status_code == 200, (route, r.text)
        bans = _get(client, "matchup", window=window, opponent=o["value"]).json()
        assert bans["team_bans"]


def test_the_team_itself_is_refused(client: TestClient) -> None:
    r = _get(client, "matchup", opponent=A, window="all")
    assert r.json() == {
        "code": "same_team",
        "params": {"team": A},
    }


@pytest.mark.parametrize("window", [None, "all", "2026"])
def test_every_side_and_the_games_of_a_series_answer_and_the_rest_do_not(
    client: TestClient, window: str | None
) -> None:
    params = {"window": window} if window else {}
    for route in ("players", "habits"):
        for side in ("blue", "red"):
            assert _get(client, route, side=side, **params).status_code == 200
        for k in range(1, 6):
            r = _get(client, route, game_number=k, **params)
            assert r.status_code == (200 if k in (1, 2) else 404), (route, k, r.text)
            if k not in (1, 2):
                assert r.json()["params"]["game_number"] == k
    habits = _get(client, "habits", **params).json()
    sides = [_get(client, "habits", side=s, **params).json() for s in ("blue", "red")]
    assert sum(h["record"]["games"]["total"] for h in sides) == habits["record"]["games"]["total"]
    for route in ("objectives", "economy"):
        for side in ("blue", "red"):
            assert _get(client, route, side=side, **params).status_code == 200


def test_a_filter_the_route_cannot_apply_is_422(client: TestClient) -> None:
    for route, param in (
        ("habits", {"opponent": B}),
        ("players", {"phase": "mid"}),
        ("objectives", {"game_number": 1}),
        ("economy", {"patch": "16.1"}),
        ("filters", {"role": "top"}),
    ):
        r = _get(client, route, **param)
        assert r.status_code == 422, (route, r.text)
        assert r.json()["params"] == {
            "field": next(iter(param)),
            "reason": "filter_not_applicable",
        }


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
        assert r.status_code == 200, r.text
        assert len(r.json()["team"]["rows"]) == p["cells_kept"]
        assert r.json()["phases"] == whole["phases"]
    bad = _get(client, f"maps/{kind}", phase="early")
    assert (bad.status_code, bad.json()["code"]) == (422, "invalid_request")


def test_every_team_answer_declares_its_window() -> None:
    doc = contract()
    schemas = doc["components"]["schemas"]
    for path, item in doc["paths"].items():
        if (
            not path.startswith("/api/teams/{team}/")
            or path.endswith("/forecast")
            or "/replay/" in path
            or "/matches/" in path
        ):
            continue
        ref = item["get"]["responses"]["200"]["content"]["application/json"]["schema"]["$ref"]
        assert {"window", "games"} <= schemas[ref.rsplit("/", 1)[-1]]["properties"].keys(), path


def test_the_row_filters_cut_the_rows(client: TestClient) -> None:
    whole = _get(client, "players", window="all").json()
    rows = whole["players"] + whole["also_played"]
    who, role = rows[0]["name"], rows[0]["role"]
    champ = rows[0]["champions"][0]["champion"]
    cut = _get(client, "players", player=who, window="all").json()
    assert [p["name"] for p in cut["players"] + cut["also_played"]] == [who]
    by_champ = _get(client, "players", champion=champ, window="all").json()
    assert all(
        [c["champion"] for c in p["champions"]] == [champ]
        for p in by_champ["players"] + by_champ["also_played"]
    )
    econ = _get(client, "economy", role=role, window="all").json()
    assert {r["role"] for r in econ["roles"] + econ["players"]} <= {role}
    for field in ("gd15", "outer_plates"):
        assert econ[field] is None
    whole = _get(client, "economy", window="all").json()
    assert whole["gd15"] is not None
    for cut in ({"player": who}, {"role": role}, {"champion": champ}):
        page = _get(client, "players", window="all", **cut).json()
        assert page["event"] is None
    assert _get(client, "players", window="all").json()["event"]
    assert _get(client, "players", player="nobody", window="all").json()["players"] == []
