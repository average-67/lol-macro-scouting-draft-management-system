# game_number and side on every route that takes the team filters (team, window, opponent): the two
# that declare them apply them, the others do not advertise them and refuse them (422).

from collections import Counter
from typing import Any

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from lol_draft.schemas.enums import MapKind
from support.grid import exported_app, two_team_league

A, B = "alpha-esports", "beta"
PART_ROUTES = ["players", "habits"]
SIDE_ROUTES = ["objectives", "economy"]
WHOLE_ROUTES = [
    *(f"maps/{k}" for k in MapKind),
    f"matchup?opponent={B}",
    f"sheet?opponent={B}",
    f"lines?opponent={B}",
    f"forecast?opponent={B}",
]
WINDOWS = [None, "all", "2026", "lec-spring-2026", "patches-16.1-16.1"]


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    grid = two_team_league(tmp_path_factory.mktemp("filters"))
    return TestClient(create_app(exported_app(grid)))


def _get(client: TestClient, route: str, **params: Any) -> Any:
    path, _, query = route.partition("?")
    extra = dict(pair.split("=") for pair in query.split("&") if pair)
    params = {k: v for k, v in (extra | params).items() if v is not None}
    return client.get(f"/api/teams/{A}/{path}", params=params)


def _picks(body: dict[str, Any], route: str) -> Counter[str]:
    if route == "players":
        return Counter(
            {c["champion"]: c["games"]["count"] for p in body["players"] for c in p["champions"]}
        )
    return Counter({c["champion"]: c["picked"]["count"] for c in body["champions"]})


@pytest.mark.parametrize("route", [*PART_ROUTES, *SIDE_ROUTES, *WHOLE_ROUTES])
def test_the_contract_declares_the_filters_only_where_they_apply(
    client: TestClient, route: str
) -> None:
    spec = client.get("/openapi.json").json()["paths"]
    path = route.partition("?")[0]
    operation = spec[f"/api/teams/{{team}}/{path}".replace("maps/" + path[5:], "maps/{kind}")][
        "get"
    ]
    declared = {p["name"] for p in operation["parameters"]}
    expected = {"game_number", "side"} if route in PART_ROUTES else set()
    assert declared & {"game_number", "side"} == (
        expected or ({"side"} if route in SIDE_ROUTES else set())
    )


@pytest.mark.parametrize("route", WHOLE_ROUTES)
@pytest.mark.parametrize("filters", [{"game_number": 1}, {"side": "red"}])
def test_a_route_without_the_filters_refuses_them(
    client: TestClient, route: str, filters: dict[str, Any]
) -> None:
    assert _get(client, route).status_code == 200
    r = _get(client, route, **filters)
    assert (r.status_code, r.json()["code"]) == (422, "invalid_request")
    assert r.json()["params"]["reason"] == "filter_not_applicable"


@pytest.mark.parametrize("route", PART_ROUTES)
@pytest.mark.parametrize("window", WINDOWS)
def test_every_part_answers_in_every_window(
    client: TestClient, route: str, window: str | None
) -> None:
    for filters in ({"game_number": 1}, {"game_number": 2}, {"side": "blue"}, {"side": "red"}):
        r = _get(client, route, window=window, **filters)
        assert r.status_code == 200, (filters, r.text)


@pytest.mark.parametrize("route", PART_ROUTES)
def test_the_sides_and_the_game_numbers_each_add_up_to_the_whole(
    client: TestClient, route: str
) -> None:
    whole = _picks(_get(client, route).json(), route)
    by_side = sum(
        (_picks(_get(client, route, side=s).json(), route) for s in ("blue", "red")), Counter()
    )
    by_game = sum(
        (_picks(_get(client, route, game_number=k).json(), route) for k in (1, 2)), Counter()
    )
    assert whole
    assert by_side == whole
    assert by_game == whole


def test_draft_habits_count_only_the_slice(client: TestClient) -> None:
    whole = _get(client, "habits").json()
    red = _get(client, "habits", side="red").json()
    assert (whole["record"]["games"]["total"], red["record"]["games"]["total"]) == (24, 12)
    assert red["record"]["blue"]["total"] == 0
    assert red["record"]["red"]["total"] == 12
    one = _get(client, "habits", game_number=1).json()
    assert one["record"]["games"]["total"] == 12


@pytest.mark.parametrize("route", PART_ROUTES)
def test_a_game_number_the_data_lacks_is_empty_not_whole(client: TestClient, route: str) -> None:
    r = _get(client, route, game_number=3)
    assert (r.status_code, r.json()["code"]) == (404, "no_games_in_window")


@pytest.mark.parametrize("route", PART_ROUTES)
@pytest.mark.parametrize(
    "bad", [{"game_number": 0}, {"game_number": 6}, {"game_number": "x"}, {"side": "green"}]
)
def test_a_bad_filter_is_422(client: TestClient, route: str, bad: dict[str, Any]) -> None:
    r = _get(client, route, **bad)
    assert (r.status_code, r.json()["code"]) == (422, "invalid_request")


@pytest.mark.parametrize("route", PART_ROUTES)
def test_both_filters_together_are_422(client: TestClient, route: str) -> None:
    r = _get(client, route, game_number=1, side="red")
    assert r.json() == {"code": "invalid_request", "params": {"reason": "game_number_and_side"}}


def test_the_league_beside_a_slice_is_the_same_slice_of_the_league(client: TestClient) -> None:
    def league_n(**filters: Any) -> int:
        return _get(client, "habits", **filters).json()["champions"][0]["league"]["total"]

    assert league_n() == 24  # every other team: the team itself is not its own baseline
    assert league_n(side="red") == 12
    assert league_n(game_number=1) == 12


@pytest.mark.parametrize("route", SIDE_ROUTES)
def test_a_macro_route_takes_a_side_and_the_sides_add_up(client: TestClient, route: str) -> None:
    def games(**filters: Any) -> int:
        body = _get(client, route, **filters)
        assert body.status_code == 200, body.text
        body = body.json()
        return (body["vision"] if route == "objectives" else body["gd15"])["games"]["total"]

    assert games() == 24
    assert games(side="blue") + games(side="red") == 24
    assert games(side="red") == 12


@pytest.mark.parametrize("route", SIDE_ROUTES)
def test_a_macro_route_refuses_game_number(client: TestClient, route: str) -> None:
    assert _get(client, route, game_number=1).status_code == 422


@pytest.mark.parametrize("route", [*PART_ROUTES, *SIDE_ROUTES])
@pytest.mark.parametrize("name", ["result", "gone", "league"])
def test_a_route_refuses_the_filters_of_other_routes(
    client: TestClient, route: str, name: str
) -> None:
    r = _get(client, route, **{name: "x"})
    assert r.status_code == 422
    assert r.json()["params"] == {"field": name, "reason": "filter_not_applicable"}
