from typing import TYPE_CHECKING

import pytest

from lol_draft.cli import main
from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.dao.loads import read_evaluation
from lol_draft.dao.store import connect
from lol_draft.evaluate import evaluation as suites
from lol_draft.evaluate.draft.score import Report
from lol_draft.schemas.checks.evaluation import EvalRow, Evaluation
from lol_draft.schemas.enums import CheckKey, EvalKind, Scope
from support.client import client_of
from support.world import served_evaluation, two_team_league

if TYPE_CHECKING:
    from pathlib import Path

    from conftest import Save

ROW = EvalRow(
    key=CheckKey.draft_lists,
    season=2026,
    kind=EvalKind.pick_in_list,
    phase=1,
    lists=Scope.all,
    shown=5,
    hit=Share(count=3, total=4),
    league=None,
    gain=None,
    gain_low=None,
    gain_high=None,
    evidence=Evidence.untested,
)


def _saved(url: str) -> Evaluation | None:
    engine = connect(url)
    try:
        return read_evaluation(engine)
    finally:
        engine.dispose()


def _suite(monkeypatch: pytest.MonkeyPatch, evaluation: Evaluation) -> None:
    suite = suites.Suite(evaluation, Report())
    monkeypatch.setattr(suites, "run", lambda *_: suite)


def test_evaluate_writes_the_page_and_saves_what_the_app_serves(
    save: Save, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    url = save(two_team_league())
    monkeypatch.setenv("DATABASE_URL", url)
    found = served_evaluation().model_copy(update={"rows": [ROW]})
    _suite(monkeypatch, found)
    page = tmp_path / "evaluation.md"

    assert main(["evaluate", "--markdown", str(page)]) == 0

    assert page.read_text()
    assert _saved(url) == found
    assert client_of(url).get("/api/accuracy").status_code == 200


def test_only_a_strict_evaluate_fails_when_a_test_differs_from_what_is_served(
    save: Save, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    url = save(two_team_league())
    monkeypatch.setenv("DATABASE_URL", url)
    found = Evaluation(rows=[], by_step=[])
    _suite(monkeypatch, found)
    args = ["evaluate", "--markdown", str(tmp_path / "evaluation.md")]

    assert main(args) == 0
    assert main([*args, "--strict"]) == 1

    assert _saved(url) == found


@pytest.mark.parametrize("stored", ["did not hold", "no test"])
def test_the_api_works_when_the_evaluation_differs_from_what_is_served(
    save: Save, stored: str
) -> None:
    world = two_team_league()
    notes = served_evaluation().tests
    if stored == "no test":
        notes = notes[1:]
    else:
        notes = [n.model_copy(update={"evidence": Evidence.history}) for n in notes]
    world.evaluation = Evaluation(rows=[], by_step=[], tests=notes)
    client = client_of(save(world))

    accuracy = client.get("/api/accuracy")
    flags = client.get("/api/teams/alpha-esports/flags")

    assert (accuracy.status_code, flags.status_code) == (200, 200)
    rows = accuracy.json()["rows"]
    assert not any(r["better"] for r in rows)
    assert bool(rows) == (stored == "did not hold")
