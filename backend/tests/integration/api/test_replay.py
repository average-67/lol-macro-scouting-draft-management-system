from dataclasses import replace
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from lol_draft.api.app import create_app
from lol_draft.core.rules import SERVED
from lol_draft.core.settings import Settings
from lol_draft.evaluate.draft_walk import evaluate
from lol_draft.export import writer
from lol_draft.schemas.evaluation import Evaluation, TestNote
from support.grid import A5, B5, START, FakeGrid, FakeTeam, build_of, game

type World = tuple[TestClient, Evaluation]
A = "alpha-esports"
URL = f"/api/teams/{A}/replay"


@pytest.fixture(scope="module")
def world(tmp_path_factory: pytest.TempPathFactory) -> World:
    root = tmp_path_factory.mktemp("replay")
    a, b = FakeTeam.of("Alpha Esports"), FakeTeam.of("Beta")
    grid = FakeGrid(root)
    for i in range(9):
        grid.add(
            "LEC - Spring 2026",
            START + timedelta(days=i),
            game(a, b, [f"Top{i % 4}", *A5[1:]], [*B5[:4], f"Sup{i % 3}"]),
        )
    build = build_of(grid)
    scored = evaluate(build, start=START + timedelta(days=2))
    # the served-test notes the export checks come from the rules, not from nine synthetic games
    notes = [TestNote(key=k, evidence=e) for k, e in SERVED.items()]
    evaluation = scored.model_copy(update={"rows": [], "tests": notes})
    out = root / "app.duckdb"
    assert writer.run(build, out, evaluation).issues == ()
    return TestClient(create_app(replace(Settings.from_env(), app_db=out))), evaluation


def _replayable(client: TestClient, team: str) -> list[str]:
    matches = client.get(f"/api/teams/{team}/history").json()["matches"]
    return [m["key"] for m in matches if m["replay"]]


def test_the_history_lists_the_replayable_series_newest_first(world: World) -> None:
    client, _ = world
    keys = _replayable(client, A)
    assert keys == sorted(keys, reverse=True)
    assert keys[0] == "2026-03-09-alpha-esports-beta"
    assert len(keys) == 7


def test_a_series_replays_the_teams_steps_with_a_running_hit(world: World) -> None:
    client, _ = world
    body = client.get(f"{URL}/2026-03-05-alpha-esports-beta").json()
    assert body["opponent"] == "beta"
    steps = [s for g in body["games"] for s in g["steps"]]
    assert len(steps) == 10  # one game, the team acts at 10 of 20 steps
    scored = [s for s in steps if s["hit"] is not None]
    assert (body["hit"]["count"], body["hit"]["total"]) == (
        sum(s["hit"] for s in scored),
        len(scored),
    )
    assert steps[-1]["running"] == {**body["hit"]}
    assert all(s["running"]["total"] <= body["hit"]["total"] for s in steps)
    assert all(s["champion"] in s["shown"] for s in scored if s["hit"])


# both teams' replays of the league together are the evaluation's step counts
def test_every_team_replay_adds_up_to_the_evaluation(world: World) -> None:
    client, evaluation = world
    total = 0
    for team in (A, "beta"):
        for key in _replayable(client, team):
            total += client.get(f"/api/teams/{team}/replay/{key}").json()["hit"]["total"]
    assert total == sum(h.hit.total for h in evaluation.by_step)


def test_the_history_flags_the_series_it_can_replay(world: World) -> None:
    client, _ = world
    matches = client.get(f"/api/teams/{A}/history").json()["matches"]
    assert [m["replay"] for m in matches] == [True] * 7 + [False] * 2


def test_an_unknown_series_or_team_is_404(world: World) -> None:
    client, _ = world
    r = client.get(f"{URL}/2026-03-01-alpha-esports-beta")
    assert (r.status_code, r.json()["code"]) == (404, "no_games_in_window")
    assert client.get("/api/teams/nobody/replay/2026-03-05-alpha-esports-beta").status_code == 404
