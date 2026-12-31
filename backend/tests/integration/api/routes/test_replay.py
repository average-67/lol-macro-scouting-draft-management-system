from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

import pytest
from fastapi.testclient import TestClient

from lol_draft.core.rules import SERVED
from lol_draft.dao.store import Store, connect
from lol_draft.evaluate.draft.steps import evaluate
from lol_draft.schemas.checks.evaluation import Evaluation, TestNote
from support.client import client_of
from support.world import A5, B5, Side, World

if TYPE_CHECKING:
    from conftest import Save

type Scored = tuple[TestClient, Evaluation]
A = "alpha-esports"
URL = f"/api/teams/{A}/replay"
START = datetime(2026, 3, 1, tzinfo=UTC)


@pytest.fixture(scope="module")
def world(save: Save) -> Scored:
    league = World(names={A: "Alpha Esports", "beta": "Beta"})
    for i in range(9):
        league.game(
            Side(A, [f"Top{i % 4}", *A5[1:]], [f"BanB{k}" for k in range(5)]),
            Side("beta", [*B5[:4], f"Sup{i % 3}"], [f"BanR{k}" for k in range(5)]),
            event="LEC - Spring 2026",
            league="LEC",
            when=START + timedelta(days=i),
        )
    engine = connect(save(league))
    try:
        scored = evaluate(Store(engine), start=START + timedelta(days=2))
    finally:
        engine.dispose()
    notes = [TestNote(key=k, evidence=e) for k, e in SERVED.items()]
    league.evaluation = scored.model_copy(update={"rows": [], "tests": notes})
    return client_of(save(league)), league.evaluation


def _replayable(client: TestClient, team: str) -> list[str]:
    matches = client.get(f"/api/teams/{team}/history").json()["matches"]
    return [m["key"] for m in matches if m["replay"]]


def test_the_history_lists_the_replayable_series_newest_first(world: Scored) -> None:
    client, _ = world
    keys = _replayable(client, A)
    assert keys == sorted(keys, reverse=True)
    assert keys[0] == "2026-03-09-alpha-esports-beta"
    assert len(keys) == 7


def test_a_series_replays_the_teams_steps_with_a_running_hit(world: Scored) -> None:
    client, _ = world
    body = client.get(f"{URL}/2026-03-05-alpha-esports-beta").json()
    assert body["opponent"] == "beta"
    steps = [s for g in body["games"] for s in g["steps"]]
    assert len(steps) == 10
    scored = [s for s in steps if s["hit"] is not None]
    assert (body["hit"]["count"], body["hit"]["total"]) == (
        sum(s["hit"] for s in scored),
        len(scored),
    )
    assert steps[-1]["running"] == {**body["hit"]}
    assert all(s["running"]["total"] <= body["hit"]["total"] for s in steps)
    assert all(s["played"][0] in s["shown"] for s in scored if s["hit"])


def test_every_team_replay_adds_up_to_the_evaluation(world: Scored) -> None:
    client, evaluation = world
    total = 0
    for team in (A, "beta"):
        for key in _replayable(client, team):
            total += client.get(f"/api/teams/{team}/replay/{key}").json()["hit"]["total"]
    assert total == sum(h.hit.total for h in evaluation.by_step)


def test_the_history_flags_the_series_it_can_replay(world: Scored) -> None:
    client, _ = world
    matches = client.get(f"/api/teams/{A}/history").json()["matches"]
    assert [m["replay"] for m in matches] == [True] * 7 + [False] * 2


def test_an_unknown_series_or_team_is_404(world: Scored) -> None:
    client, _ = world
    r = client.get(f"{URL}/2026-03-01-alpha-esports-beta")
    assert (r.status_code, r.json()["code"]) == (404, "no_games_in_window")
    assert client.get("/api/teams/nobody/replay/2026-03-05-alpha-esports-beta").status_code == 404
