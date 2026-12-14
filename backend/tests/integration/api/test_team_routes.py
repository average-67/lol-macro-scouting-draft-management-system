from datetime import timedelta
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from lol_draft.schemas.draft_habits import HabitsOut
from lol_draft.schemas.enums import MapKind
from lol_draft.schemas.matchup import MatchupOut
from lol_draft.schemas.players import PlayersOut
from lol_draft.services import sheet as sheet_service
from support.grid import A5, B5, START, exported_app, game, two_team_league
from support.urls import GETS

if TYPE_CHECKING:
    from pathlib import Path

A, B = "alpha-esports", "beta"
FEATURES = ["players", "habits", "objectives", "economy"]


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    grid = two_team_league(tmp_path_factory.mktemp("team"))
    return TestClient(create_app(exported_app(grid)))


@pytest.mark.parametrize(
    "path", [*FEATURES, *(f"maps/{k}" for k in MapKind)], ids=lambda p: p.replace("/", "-")
)
def test_every_feature_answers_in_every_window(client: TestClient, path: str) -> None:
    for window in (None, "patches-16.1-16.1", "all", "2026", "lec-spring-2026"):
        r = client.get(f"/api/teams/{A}/{path}", params={"window": window} if window else {})
        assert r.status_code == 200, (window, r.text)


def test_a_slice_is_a_stored_variant(client: TestClient) -> None:
    url = f"/api/teams/{A}/habits"
    assert client.get(url).json()["games"] == 24
    assert client.get(url, params={"game_number": 2}).json()["games"] == 12
    assert client.get(url, params={"side": "red"}).json()["games"] == 12
    players = client.get(f"/api/teams/{A}/players", params={"game_number": 1}).json()
    assert {p["games"]["n"] for p in players["players"]} == {12}
    missing = client.get(url, params={"game_number": 3})
    assert (missing.status_code, missing.json()["code"]) == (404, "no_games_in_window")
    assert missing.json()["params"] == {"team": A, "window": "patches-16.1-16.1", "game_number": 3}


def test_the_scope_names_the_cut(client: TestClient) -> None:
    url = f"/api/teams/{A}/habits"
    scope = client.get(url, params={"game_number": 2}).json()["scope"]
    assert (scope["game_number"], scope["side"], scope["played"]) == (2, None, 24)
    assert client.get(url, params={"side": "red"}).json()["scope"]["side"] == "red"


def test_one_filter_at_a_time(client: TestClient) -> None:
    r = client.get(f"/api/teams/{A}/habits", params={"game_number": 1, "side": "blue"})
    assert (r.status_code, r.json()["code"]) == (422, "invalid_request")


def test_the_bans_between_two_teams_are_the_matchup_s_alone(client: TestClient) -> None:
    habits = client.get(f"/api/teams/{A}/habits", params={"opponent": B}).json()
    assert not {"target_bans", "bans_aimed", "slots", "phases", "blind"} & habits.keys()
    out = client.get(f"/api/teams/{A}/matchup", params={"opponent": B}).json()
    assert out["our_bans"]
    assert not {"forecast", "mirror_bans", "bans_aimed"} & out.keys()


def test_the_ward_map_is_estimated(client: TestClient) -> None:
    wards = client.get(f"/api/teams/{A}/maps/wards").json()
    assert wards["evidence"] == "estimated"
    assert wards["team"]["columns"] == ["cell", "side", "count"]
    assert client.get(f"/api/teams/{A}/maps/kills").json()["evidence"] == "history"
    assert client.get(f"/api/teams/{A}/maps/vision").status_code == 422


def test_matchup_requires_opponent(client: TestClient) -> None:
    for path in ("matchup", "sheet"):
        r = client.get(f"/api/teams/{A}/{path}")
        assert (r.status_code, r.json()["code"]) == (422, "invalid_request"), path
        same = client.get(f"/api/teams/{A}/{path}", params={"opponent": A})
        assert (same.status_code, same.json()["code"]) == (422, "invalid_opponent")


def test_matchup_is_stored_per_pair_and_window(client: TestClient) -> None:
    for window in (None, "all", "lec-spring-2026"):
        params = {"opponent": B} | ({"window": window} if window else {})
        out = client.get(f"/api/teams/{A}/matchup", params=params).json()
        records = out["strength"]["records"]
        assert {k: r["n"] for k, r in records.items()} == {A: 24, B: 24}
        assert out["strength"]["word"] in {"close", "clear_edge"}
        assert all(b["rate"]["n"] == 24 for b in out["our_bans"])
    other = client.get(f"/api/teams/{B}/matchup", params={"opponent": A}).json()
    assert other["our_bans"] == out["their_bans"]


# the sheet is the stored players, habits and matchup answers put together
def test_sheet_uses_only_answers(client: TestClient) -> None:
    params = {"opponent": B, "window": "all"}
    sheet = client.get(f"/api/teams/{A}/sheet", params=params).json()
    players = client.get(f"/api/teams/{A}/players", params={"window": "all"}).json()
    habits = client.get(f"/api/teams/{A}/habits", params={"window": "all"}).json()
    matchup = client.get(f"/api/teams/{A}/matchup", params=params).json()
    composed = sheet_service.compose(
        PlayersOut.model_validate(players),
        HabitsOut.model_validate(habits),
        MatchupOut.model_validate(matchup),
    )
    scope = {
        "window": "all",
        "played": 24,
        "side": None,
        "game_number": None,
        "opponent": B,
        "player": None,
        "role": None,
        "champion": None,
    }
    assert sheet == {**composed.model_dump(mode="json"), "scope": scope}
    assert sheet["our_bans"] == matchup["our_bans"]
    assert sheet["first_bans"] == habits["first_bans"]
    assert sheet["first_picks"] == habits["first_picks"]


def test_reference_is_one_stored_row(client: TestClient) -> None:
    out = client.get("/api/reference").json()
    gate = [r for r in out["evaluation"] if r["kind"] == "win_gate"]
    assert [r["season"] for r in gate] == [2026]
    assert (gate[0]["evidence"], gate[0]["key"]) == ("untested", "win_gate")
    assert "league_facts" not in out
    assert len(out["evaluation"]) == 1  # the test world exports without the list test


def _tests_named(value: object) -> set[str]:
    if isinstance(value, dict):
        named = value.get("test")
        found = {named} if isinstance(named, str) and "evidence" in value else set()
        return found.union(*(_tests_named(v) for v in value.values()))
    if isinstance(value, list):
        return set().union(*(_tests_named(v) for v in value))
    return set()


# every `test` an answer names is a key of /api/reference `tests`
def test_every_test_key_resolves_in_the_reference(client: TestClient) -> None:
    known = {t["key"] for t in client.get("/api/reference").json()["tests"]}
    used: set[str] = set()
    for url in GETS:
        used |= _tests_named(client.get(url).json())
    assert "macro_cs15" in used
    rows = client.get("/api/reference").json()["evaluation"]
    assert {r["key"] for r in rows} <= known
    assert used <= known, used - known


def test_a_slice_of_one_game_is_below_the_floor_not_empty(tmp_path: Path) -> None:
    grid = two_team_league(tmp_path)
    a, b = grid.series[0].games[0].blue, grid.series[0].games[0].red
    grid.add(
        "LEC - Spring 2026",
        START + timedelta(days=20),
        game(a, b, A5, B5),
        game(b, a, B5, A5),
        game(a, b, A5, B5),
    )
    one = TestClient(create_app(exported_app(grid)))
    url = f"/api/teams/{A}/habits"
    floor = one.get(url, params={"game_number": 3})
    assert (floor.status_code, floor.json()["code"]) == (404, "below_privacy_floor")
    assert floor.json()["params"] == {
        "team": A,
        "window": "patches-16.1-16.1",
        "feature": "habits",
        "game_number": 3,
    }
    assert one.get(url, params={"game_number": 4}).json()["code"] == "no_games_in_window"
    assert one.get(f"/api/teams/{A}/players", params={"game_number": 3}).status_code == 404
    r2 = one.get(url, params={"game_number": 2})
    assert r2.status_code == 200, r2.text
    gone = one.get("/api/teams/nobody/habits")
    assert gone.json()["code"] == "team_not_found"


def test_the_jungle_start_is_in_objectives_for_the_whole_window_only(client: TestClient) -> None:
    whole = client.get(f"/api/teams/{A}/objectives").json()["jungle"]
    assert whole["evidence"] == "history"
    assert whole["team"]["n"] > 0
    assert client.get(f"/api/teams/{A}/objectives", params={"side": "red"}).json()["jungle"] is None
    assert client.get(f"/api/teams/{A}/jungle").status_code == 404


def test_the_fearless_buckets_are_in_the_habits_for_the_whole_window_only(
    client: TestClient,
) -> None:
    url = f"/api/teams/{A}/habits"
    whole = client.get(url).json()["fearless"]
    assert whole["proven_bans"]["evidence"] == "history"
    assert len(whole["champions"][0]["team"]) == 5
    assert client.get(url, params={"side": "red"}).json()["fearless"] is None
    assert client.get(f"/api/teams/{A}/fearless").status_code == 404
