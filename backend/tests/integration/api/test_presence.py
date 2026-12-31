from typing import TYPE_CHECKING

import pytest

from lol_draft.api.app import contract
from support.client import client_of
from support.world import A5, B5, Side, World

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from conftest import Save


@pytest.fixture(scope="module")
def client(save: Save) -> TestClient:
    world = World()
    alpha, beta = Side("a", A5, ["Zed", "Lux"]), Side("b", B5, ["Zed", "Ornn"])
    world.game(alpha, beta, league="LCS")
    world.game(alpha, beta, league="LCS")
    world.game(alpha, beta, league="LEC", patch="16.2")
    world.game(alpha, beta, league="LEC", patch="16.2", detail=False)
    return client_of(save(world))


def test_picks_sum_to_ten_a_game_and_games_are_stated_once(client: TestClient) -> None:
    body = client.get("/api/champions/presence", params={"league": "LCS", "patch": "16.1"}).json()
    assert body["games"] == 2
    assert sum(c["picked"] for c in body["champions"]) == 10 * body["games"]
    zed = next(c for c in body["champions"] if c["champion"] == "Zed")
    assert zed == {"champion": "Zed", "picked": 0, "banned": 4}


def test_the_league_filter_counts_games_with_and_without_detail(client: TestClient) -> None:
    lec = client.get("/api/champions/presence", params={"league": "LEC"}).json()
    assert (lec["league"], lec["patch"], lec["games"]) == ("LEC", None, 2)
    assert sum(c["picked"] for c in lec["champions"]) == 20
    everything = client.get("/api/champions/presence").json()
    assert everything["games"] == 4


def test_an_unknown_league_or_patch_is_a_404(client: TestClient) -> None:
    gone = client.get("/api/champions/presence", params={"league": "Nope"})
    assert gone.status_code == 404
    assert gone.json()["code"] == "league_not_found"
    empty = client.get("/api/champions/presence", params={"patch": "99.9"})
    assert empty.status_code == 404
    assert empty.json()["code"] == "no_games_in_window"
    assert empty.json()["params"] == {"patch": "99.9"}


def test_contract_presence_404_example_shows_its_filters() -> None:
    example = contract()["paths"]["/api/champions/presence"]["get"]["responses"]["404"]["content"][
        "application/json"
    ]["examples"]["no_games_in_window"]["value"]
    assert example == {
        "code": "no_games_in_window",
        "params": {"league": "LEC", "patch": "16.1"},
    }
