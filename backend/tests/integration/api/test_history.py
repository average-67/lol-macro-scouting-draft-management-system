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
    assert body["window"]["key"] == "all"
    assert (body["games"], body["record"]["total"], body["series_record"]["total"]) == (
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
    assert game["game_number"] == 1
    assert len(game["picks"]) == len(game["their_picks"]) == 5
    assert [m["date"] for m in body["matches"]] == sorted(
        (m["date"] for m in body["matches"]), reverse=True
    )


def test_the_series_score_counts_its_games(client: TestClient) -> None:
    for m in _get(client)["matches"]:
        assert m["score"]["total"] == len(m["games"]) == 2
        assert m["score"]["count"] == sum(g["won"] for g in m["games"])
        assert m["won"] == (2 * m["score"]["count"] > m["score"]["total"])


def test_the_record_counts_the_listed_games(client: TestClient) -> None:
    body = _get(client)
    games = [g for m in body["matches"] for g in m["games"]]
    assert body["record"]["count"] == sum(g["won"] for g in games)
    assert body["series_record"]["count"] == sum(m["won"] for m in body["matches"])


# head to head is this route with `opponent`: its games equal the matchup's head_to_head
def test_the_opponent_cut_equals_the_matchup_record(client: TestClient) -> None:
    mine = _get(client, opponent=B, window="all")
    pair = client.get(f"/api/teams/{A}/matchup", params={"opponent": B, "window": "all"}).json()
    head = pair["head_to_head"]
    assert (mine["record"]["count"], mine["record"]["total"]) == (
        head["games"]["count"],
        head["games"]["total"],
    )
    assert (mine["series_record"]["count"], mine["series_record"]["total"]) == (
        head["series_won"]["count"],
        head["series_won"]["total"],
    )


def test_the_champion_cut_equals_a_pick_count(client: TestClient) -> None:
    body = _get(client, champion="Ahri")
    assert body["record"]["total"] == 24  # Alpha picks Ahri in every game
    assert _get(client, champion="Nobody")["matches"] == []


def test_the_patch_cut_keeps_that_patch(client: TestClient) -> None:
    assert _get(client, patch="16.1")["record"]["total"] == 24
    empty = _get(client, patch="9.9")
    assert (empty["record"]["total"], empty["matches"]) == (0, [])


def test_bad_opponents(client: TestClient) -> None:
    same = client.get(URL, params={"opponent": A})
    assert (same.status_code, same.json()["code"]) == (422, "same_team")
    unknown = client.get(URL, params={"opponent": "nobody"})
    assert (unknown.status_code, unknown.json()["code"]) == (404, "team_not_found")
    assert client.get("/api/teams/nobody/history").status_code == 404


def test_the_side_and_result_cuts_keep_matching_games(client: TestClient) -> None:
    every = [g for m in _get(client)["matches"] for g in m["games"]]
    red = _get(client, side="red")
    assert red["record"]["total"] == sum(g["side"] == "red" for g in every)
    assert all(g["side"] == "red" for m in red["matches"] for g in m["games"])
    won = _get(client, result="won")
    assert won["record"]["total"] == won["record"]["count"] == sum(g["won"] for g in every)
    lost = _get(client, result="lost")
    assert lost["record"]["count"] == 0
    assert _get(client, side="red", result="won")["record"]["total"] <= won["record"]["total"]


def test_the_player_cut_and_the_steps(client: TestClient) -> None:
    every = [g for m in _get(client)["matches"] for g in m["games"]]
    who = next(p for g in every for p in g["players"] if p)
    mine = _get(client, player=who)
    assert 0 < mine["record"]["total"] <= len(every)
    assert _get(client, player="nobody")["matches"] == []
    step = every[0]["steps"][0]
    assert set(step) == {"step", "kind", "who", "side", "champion", "role"}
    assert client.get(URL, params={"result": "draw"}).status_code == 422


def test_how_needs_a_champion_and_narrows_it(client: TestClient) -> None:
    every = [g for m in _get(client)["matches"] for g in m["games"]]
    first = _get(client, champion="Ahri", how="picked", side="red", game_number=2)
    red = [
        g for g in every if g["side"] == "red" and g["game_number"] == 2 and "Ahri" in g["picks"]
    ]
    assert first["record"]["total"] == len(red) > 0
    assert _get(client, champion="Ahri", how="banned_against")["record"]["total"] == sum(
        "Ahri" in g["their_bans"] for g in every
    )
    alone = client.get(URL, params={"how": "picked"})
    assert (alone.status_code, alone.json()) == (
        422,
        {"code": "invalid_request", "params": {"field": "how", "reason": "champion_required"}},
    )
    assert client.get(URL, params={"champion": "Ahri", "how": "x"}).status_code == 422
