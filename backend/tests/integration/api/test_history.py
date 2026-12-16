from typing import Any

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from support.grid import exported_app, two_team_league

A, B = "alpha-esports", "beta"
URL = f"/api/teams/{A}/history"


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    grid = two_team_league(tmp_path_factory.mktemp("history"))
    return TestClient(create_app(exported_app(grid)))


def _get(client: TestClient, **params: Any) -> Any:
    r = client.get(URL, params=params)
    assert r.status_code == 200, r.text
    return r.json()


def test_the_history_lists_series_newest_first_with_both_drafts(client: TestClient) -> None:
    body = _get(client)
    assert body["evidence"] == "history"
    assert body["scope"]["window"] == "all"
    assert (body["scope"]["played"], body["record"]["n"], body["series_record"]["n"]) == (
        24,
        24,
        12,
    )
    first = body["matches"][0]
    assert first["key"] == "2026-03-12-alpha-esports-beta"
    assert (first["opponent"], first["event"], first["date"]) == (
        B,
        "LEC - Spring 2026",
        "2026-03-12",
    )
    game = first["games"][0]
    assert game["number"] == 1
    assert len(game["picks"]) == len(game["their_picks"]) == 5
    assert [m["date"] for m in body["matches"]] == sorted(
        (m["date"] for m in body["matches"]), reverse=True
    )


def test_the_series_score_counts_its_games(client: TestClient) -> None:
    for m in _get(client)["matches"]:
        assert m["score"]["n"] == len(m["games"]) == 2
        assert m["score"]["x"] == sum(g["won"] for g in m["games"])
        assert m["won"] == (2 * m["score"]["x"] > m["score"]["n"])


def test_the_record_counts_the_listed_games(client: TestClient) -> None:
    body = _get(client)
    games = [g for m in body["matches"] for g in m["games"]]
    assert body["record"]["x"] == sum(g["won"] for g in games)
    assert body["series_record"]["x"] == sum(m["won"] for m in body["matches"])


# head to head is this route with `opponent`: its games equal the matchup's head_to_head
def test_the_opponent_cut_equals_the_matchup_record(client: TestClient) -> None:
    mine = _get(client, opponent=B, window="all")
    pair = client.get(f"/api/teams/{A}/matchup", params={"opponent": B, "window": "all"}).json()
    head = pair["head_to_head"]
    assert (mine["record"]["x"], mine["record"]["n"]) == (head["games"]["x"], head["games"]["n"])
    assert (mine["series_record"]["x"], mine["series_record"]["n"]) == (
        head["series_won"]["x"],
        head["series_won"]["n"],
    )
    assert mine["scope"]["opponent"] == B


def test_the_champion_cut_equals_a_pick_count(client: TestClient) -> None:
    body = _get(client, champion="Ahri")
    assert body["record"]["n"] == 24  # Alpha picks Ahri in every game
    assert body["scope"]["champion"] == "Ahri"
    assert _get(client, champion="Nobody")["matches"] == []


def test_the_patch_cut_keeps_that_patch(client: TestClient) -> None:
    assert _get(client, patch="16.1")["record"]["n"] == 24
    empty = _get(client, patch="9.9")
    assert (empty["record"]["n"], empty["matches"]) == (0, [])


def test_a_last_window_lists_the_latest_games(client: TestClient) -> None:
    body = _get(client, window="last-5")
    assert body["record"]["n"] == 5
    assert body["matches"][0]["key"] == "2026-03-12-alpha-esports-beta"


def test_bad_opponents(client: TestClient) -> None:
    same = client.get(URL, params={"opponent": A})
    assert (same.status_code, same.json()["code"]) == (422, "invalid_opponent")
    unknown = client.get(URL, params={"opponent": "nobody"})
    assert (unknown.status_code, unknown.json()["code"]) == (404, "team_not_found")
    assert client.get("/api/teams/nobody/history").status_code == 404
