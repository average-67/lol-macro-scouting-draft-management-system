import re
from dataclasses import replace
from typing import TYPE_CHECKING, Any, cast

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import contract, create_app
from lol_draft.core.settings import Settings
from lol_draft.schemas.enums import MapKind
from support.world import served_evaluation, two_team_league

if TYPE_CHECKING:
    from collections.abc import Iterator

    from fastapi import FastAPI

    from conftest import Save
    from lol_draft.schemas.catalog import Filters
    from support.world import World

FORBIDDEN_KEYS = {"game", "series", "game_id", "series_id"}
GATE = "sky"
FIRST_GAME, FIRST_SERIES = 910_000, 920_000


def _renumbered(world: World) -> set[int]:
    for rows in (world.games, world.draft, world.players, world.teams, world.takes):
        for row in rows:
            row["game"] += FIRST_GAME
    for row in world.games:
        row["series"] += FIRST_SERIES
    return {row[key] for row in world.games for key in ("game", "series")}


@pytest.fixture(scope="module")
def ids() -> set[int]:
    return _renumbered(two_team_league())


@pytest.fixture(scope="module")
def world(save: Save) -> tuple[TestClient, Settings]:
    league = two_team_league()
    _renumbered(league)
    league.evaluation = served_evaluation()
    settings = replace(Settings.from_env(), database_url=save(league))
    return TestClient(create_app(settings)), settings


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
    "/api/teams/alpha-esports/players",
    "/api/teams/beta/habits?side=red",
    "/api/teams/alpha-esports/objectives?window=lec-spring-2026",
    "/api/teams/alpha-esports/economy",
    "/api/teams/alpha-esports/maps/deaths",
    "/api/teams/alpha-esports/matchup?opponent=beta",
    "/api/teams/alpha-esports/sheet?opponent=beta",
    "/api/teams/alpha-esports/lines?opponent=beta",
    "/api/accuracy",
    "/api/champions/Aatrox/lane-counters",
    "/api/teams/beta/forecast?opponent=alpha-esports",
    "/api/planned",
    "/api/players",
    "/api/champions/presence",
    "/api/teams/alpha-esports/filters",
    "/api/teams/alpha-esports/champions",
    "/api/teams/alpha-esports/items",
    "/api/teams/alpha-esports/flags",
    "/api/teams/alpha-esports/history?opponent=beta",
    *(f"/api/teams/alpha-esports/maps/{k}" for k in MapKind if k != MapKind.deaths),
]


def test_the_walk_covers_every_route() -> None:
    asked = {url.partition("?")[0] for url in GETS}
    for path, methods in contract()["paths"].items():
        if "get" not in methods or "/replay/" in path or "/matches/" in path:
            continue
        pattern = re.sub(r"\{[^}]+\}", "[^/]+", path)
        assert any(re.fullmatch(pattern, url) for url in asked), path


def test_every_route_answers_without_ids(world: tuple[TestClient, Settings], ids: set[int]) -> None:
    client, _ = world
    named = ids | {str(i) for i in ids}
    answers = [client.get(url) for url in GETS]
    answers += [
        client.post("/api/draft/board", json=series_body()),
        client.post("/api/draft/fearless", json=series_body()),
    ]
    for r in answers:
        assert r.status_code == 200, (r.url, r.text)
        for key, value in walk(r.json()):
            counted = key == "series" and isinstance(value, dict)
            assert counted or key not in FORBIDDEN_KEYS, (r.url, key)
            assert not (isinstance(value, int | str) and value in named), (r.url, key, value)
            assert not (isinstance(key, str) and key.split(":")[0] in named), (r.url, key)


def test_board_slugs(world: tuple[TestClient, Settings]) -> None:
    client, _ = world
    board = client.post("/api/draft/board", json=series_body()).json()
    assert board["state"]["next_team"] == "beta"
    assert set(board["lineups"]) == {"alpha-esports", "beta"}


def test_unknown_team_is_404(world: tuple[TestClient, Settings]) -> None:
    client, _ = world
    assert client.get("/api/teams/nobody/players").status_code == 404
    assert client.get("/api/teams/nobody/matchup?opponent=beta").status_code == 404
    body = series_body()
    body["teams"] = ["nobody", "beta"]
    body["game1_holder"] = "nobody"
    body["games"] = []
    assert client.post("/api/draft/board", json=body).status_code == 404


def test_rule_error_is_422_with_code(world: tuple[TestClient, Settings]) -> None:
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
    assert r.json() == {"code": "wrong_turn", "params": {"step": 1, "kind": "ban", "team": "beta"}}


def test_board_and_preview_carry_the_drafters_lists(
    world: tuple[TestClient, Settings],
) -> None:
    client, _ = world
    board = client.post("/api/draft/board", json=series_body()).json()
    options = board["options"]
    assert options["team"] == "beta"
    shown = [o["champion"] for o in options["options"]]
    assert 0 < len(shown) <= 5
    assert "Zed" not in shown
    assert all(o["why"] for o in options["options"])
    assert all(
        set(w) >= {"code", "rate"} and "text" not in w for o in options["options"] for w in o["why"]
    )
    pre = client.get("/api/teams/beta/forecast", params={"opponent": "alpha-esports"}).json()
    assert pre["bans"]
    assert pre["first_picks"]


def test_team_routes_honour_the_window(
    world: tuple[TestClient, Settings],
) -> None:
    client, _ = world
    filters = client.get("/api/teams/beta/filters").json()
    assert filters["seasons"] == [{"value": "2026", "games": 24}]
    assert filters["events"] == [{"value": "lec-spring-2026", "games": 24}]
    assert filters["patches"] == [{"value": "16.1", "games": 24}]
    assert filters["opponents"] == [{"value": "alpha-esports", "games": 24}]
    assert "cells" not in filters
    keys = [w.value for w in _stored(client, "beta").windows]
    assert keys == [
        "patches-16.1-16.1",
        "all",
        "2026",
        "lec-spring-2026",
    ]
    url = "/api/teams/beta/habits"
    by_event = client.get(url, params={"window": keys[2]}).json()
    default = client.get(url).json()
    assert default["window"]["key"] == "patches-16.1-16.1"
    assert default == {**by_event, "window": default["window"]}
    assert client.get(url, params={"window": "nowhere"}).status_code == 404
    assert client.get(url, params={"window": "last-10"}).status_code == 404


def _stored(client: TestClient, team: str) -> Filters:
    app = cast("FastAPI", client.app)
    return app.state.live.current.catalog.filters(team)


def test_listed_windows_are_answered_and_unavailable_ones_are_not(
    world: tuple[TestClient, Settings],
) -> None:
    client, _ = world
    filters = client.get("/api/teams/beta/filters").json()
    assert filters.keys() == {
        "window",
        "games",
        "seasons",
        "events",
        "patches",
        "leagues",
        "markers",
        "ranges",
        "opponents",
        "players",
    }
    assert all(v.keys() == {"value", "games"} for k in ("seasons", "events") for v in filters[k])
    stored = _stored(client, "beta")
    url = "/api/teams/beta/habits"
    for entry in stored.windows:
        assert client.get(url, params={"window": entry.value}).status_code == 200
    for entry in stored.unavailable:
        assert client.get(url, params={"window": entry.value}).status_code == 404
    assert not {e.value for e in stored.unavailable} & set(filters["ranges"])
    for key in filters["ranges"]:
        assert client.get(url, params={"window": key}).status_code == 200


def test_a_repeated_get_gives_the_same_answer(world: tuple[TestClient, Settings]) -> None:
    client, _ = world
    url = "/api/teams/alpha-esports/habits"
    first, again = client.get(url), client.get(url)
    assert first.status_code == again.status_code == 200
    assert again.json() == first.json()
    assert client.get("/api/teams/nobody/players").status_code == 404


def test_cors_allows_local_pages_by_default_and_only_the_listed_origins_when_set(
    world: tuple[TestClient, Settings],
) -> None:
    client, settings = world
    preflight = {"Access-Control-Request-Method": "GET"}
    for origin in ("null", "http://localhost:5173"):
        r = client.options("/api/teams", headers={**preflight, "Origin": origin})
        assert r.headers.get("access-control-allow-origin") == origin
    hosted = TestClient(create_app(replace(settings, password=GATE)))
    r = hosted.options("/api/teams", headers={**preflight, "Origin": "http://localhost:5173"})
    assert "access-control-allow-origin" not in r.headers
    listed = replace(settings, password=GATE, cors_origins=("https://app.example",))
    gated = TestClient(create_app(listed))
    allowed = gated.options("/api/teams", headers={**preflight, "Origin": "https://app.example"})
    assert allowed.status_code == 200
    other = gated.options("/api/teams", headers={**preflight, "Origin": "null"})
    assert "access-control-allow-origin" not in other.headers


def test_the_password_guards_every_page(world: tuple[TestClient, Settings]) -> None:
    _, settings = world
    client = TestClient(create_app(replace(settings, password=GATE)))
    assert client.get("/api/teams").status_code == 401
    assert client.get("/api/docs").headers["www-authenticate"].startswith("Basic")
    assert client.get("/api/teams", auth=("coach", "wrong")).status_code == 401
    assert client.get("/api/teams", auth=("coach", "sky")).status_code == 200
    assert client.get("/api/health").status_code == 200
    assert client.get("/api/health/").status_code == 401


def test_preview_leaves_out_champions_locked_earlier_in_the_series(
    world: tuple[TestClient, Settings],
) -> None:
    client, _ = world
    url = "/api/teams/beta/forecast?opponent=alpha-esports"
    before = client.get(url).json()
    top = before["first_picks"][0]["champion"]
    after = client.get(f"{url}&gone={top}").json()
    assert top not in {o["champion"] for o in after["first_picks"] + after["bans"]}
    assert client.get(url, params={"gone": ["Ahri"] * 41}).status_code == 422
    assert client.get(url, params={"gone": "x" * 41}).status_code == 422


def test_alias_keys_answer_like_their_window(world: tuple[TestClient, Settings]) -> None:
    client, _ = world
    pairs = [(w.value, a) for w in _stored(client, "beta").windows for a in w.also]
    assert pairs
    url = "/api/teams/beta/habits"
    for window, alias in pairs:
        same = client.get(url, params={"window": window}).json()
        assert client.get(url, params={"window": alias}).json() == same
