from dataclasses import replace
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import contract, create_app
from lol_draft.core.settings import Settings
from lol_draft.export.build import run
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from pathlib import Path

A = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


@pytest.fixture(scope="module")
def client(tmp_path_factory: pytest.TempPathFactory) -> TestClient:
    root: Path = tmp_path_factory.mktemp("presence")
    db = BuildDb()
    alpha, beta = Side("a", A, ["Zed", "Lux"]), Side("b", B, ["Zed", "Ornn"])
    db.game(alpha, beta, league="LCS")
    db.game(alpha, beta, league="LCS")
    db.game(alpha, beta, league="LEC")
    db.games[2]["patch"] = "16.2"
    # a game of a source not chosen does not count
    db.game(alpha, beta, league="LEC")
    db.games[3]["patch"] = "16.2"
    db.games[3]["source"] = "open_access"
    db.draft = [{**d, "source": "open_access"} if d["game"] == "g3" else d for d in db.draft]
    db.names.update({"a": "Alpha", "b": "Beta"})
    build = db.write(root / "build.duckdb")
    try:
        assert run(build, root / "app.duckdb").issues == ()
    finally:
        build.dispose()
    return TestClient(create_app(replace(Settings.from_env(), app_db=root / "app.duckdb")))


def test_picks_sum_to_ten_a_game_and_games_are_stated_once(client: TestClient) -> None:
    body = client.get("/api/champions/presence", params={"league": "LCS", "patch": "16.1"}).json()
    assert body["games"] == 2
    assert sum(c["picked"] for c in body["champions"]) == 10 * body["games"]
    zed = next(c for c in body["champions"] if c["champion"] == "Zed")
    assert zed == {"champion": "Zed", "picked": 0, "banned": 4}


def test_the_league_filter_keeps_the_chosen_sources(client: TestClient) -> None:
    lec = client.get("/api/champions/presence", params={"league": "LEC"}).json()
    assert (lec["league"], lec["patch"], lec["games"]) == ("LEC", None, 1)
    assert sum(c["picked"] for c in lec["champions"]) == 10
    everything = client.get("/api/champions/presence").json()
    assert everything["games"] == 3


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
