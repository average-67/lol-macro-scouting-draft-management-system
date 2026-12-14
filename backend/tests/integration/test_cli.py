import os
from typing import TYPE_CHECKING
from unittest.mock import Mock

import pytest

from lol_draft import jobs
from lol_draft.cli import main
from lol_draft.core.evidence import Evidence, Rate
from lol_draft.dao.engine import connect
from lol_draft.export.privacy.settle import no_single_games
from lol_draft.export.writer import run
from lol_draft.schemas.enums import CheckKey, EvalKind, Scope, Unit
from lol_draft.schemas.reference import EvalRow, Evaluation, TestNote

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Engine

ROW = EvalRow(
    key=CheckKey.draft_lists,
    season=2026,
    kind=EvalKind.pick_in_list,
    phase=1,
    lists=Scope.all,
    shown=5,
    hit=Rate(x=3, n=4, unit=Unit.steps),
    league=None,
    gain=None,
    gain_low=None,
    gain_high=None,
    evidence=Evidence.untested,
)


def test_export_reuses_the_evaluation_until_the_build_changes(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    runs: list[Engine] = []

    def evaluate(engine: Engine) -> Evaluation:
        runs.append(engine)
        return Evaluation(rows=[ROW], by_step=[])

    monkeypatch.setattr(jobs, "evaluate", evaluate)
    monkeypatch.setattr(jobs, "repeat_from_build", lambda _: [])
    monkeypatch.setattr(jobs, "win_tests", lambda _: [])
    none = TestNote(key=CheckKey.ban_impact, evidence=Evidence.untested)
    monkeypatch.setattr(jobs, "ban_impact_test", lambda _: none)
    monkeypatch.setattr(jobs, "shrink_test", lambda _: none)
    for name in ("strength_test", "after_win_red_test", "maps_wards_test"):
        monkeypatch.setattr(jobs, name, lambda _: none)
    table = tmp_path / "build.duckdb"
    table.write_bytes(b"")
    cache = jobs.evaluation_path(table)
    build = connect(table, read_only=True)  # never opened: the evaluation is replaced

    def cached() -> Evaluation:
        return jobs.cached_evaluation(cache, table.stat().st_mtime, build)

    cached()
    assert cached().rows == [ROW]
    assert len(runs) == 1
    later = cache.stat().st_mtime + 10
    os.utime(table, (later, later))
    cached()
    assert len(runs) == 2


def test_export_cache_preserves_game_samples_for_the_privacy_floor(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    note = TestNote(
        key=CheckKey.win_estimate,
        evidence=Evidence.history,
        hit=Rate(x=1, n=2, unit=Unit.teamgames).with_game_samples(1),
    )
    evaluation = Evaluation(rows=[], by_step=[], tests=[note])
    monkeypatch.setattr(jobs, "evaluate_all", lambda _: (evaluation, []))
    table = tmp_path / "build.duckdb"
    table.write_bytes(b"")
    cache = jobs.evaluation_path(table)
    build = connect(table, read_only=True)

    jobs.cached_evaluation(cache, table.stat().st_mtime, build)
    loaded = jobs.cached_evaluation(cache, table.stat().st_mtime, build)

    loaded_note = loaded.tests[0]
    assert loaded_note.hit is not None
    assert loaded_note.hit.game_samples == 1
    payload = loaded_note.model_dump(mode="json", context={"samples": True})
    privacy_checked = no_single_games(payload)
    assert isinstance(privacy_checked, dict)
    assert isinstance(privacy_checked["hit"], dict)
    assert privacy_checked["hit"]["hidden"]


def test_ingest_refuses_the_deployable_folder(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    backend = tmp_path / "backend"
    data = backend / "data"
    data.mkdir(parents=True)
    alias = tmp_path / "alias"
    alias.symlink_to(data, target_is_directory=True)
    monkeypatch.setattr(jobs, "BACKEND", backend, raising=False)
    monkeypatch.setattr(jobs, "ingest", Mock(side_effect=AssertionError))

    assert main(["ingest", "--out", str(alias / "nested" / "build.duckdb")]) == 1


@pytest.mark.parametrize("alias_kind", ["same", "symlink", "hardlink"])
def test_export_cli_refuses_to_replace_its_build_database(tmp_path: Path, alias_kind: str) -> None:
    build = tmp_path / "build.duckdb"
    build.write_text("synthetic build")
    out = tmp_path / "alias.duckdb"
    if alias_kind == "symlink":
        out.symlink_to(build)
    elif alias_kind == "hardlink":
        os.link(build, out)
    else:
        out = build
    assert main(["export", "--build", str(build), "--out", str(out)]) == 1
    assert build.read_text() == "synthetic build"


@pytest.mark.parametrize("alias_kind", ["same", "symlink", "hardlink"])
def test_evaluate_cli_refuses_to_replace_its_build_database(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, alias_kind: str
) -> None:
    build = tmp_path / "build.duckdb"
    build.write_text("synthetic build")
    markdown = tmp_path / "alias.md"
    if alias_kind == "symlink":
        markdown.symlink_to(build)
    elif alias_kind == "hardlink":
        os.link(build, markdown)
    else:
        markdown = build
    evaluate = Mock(return_value=Evaluation(rows=[ROW], by_step=[]))
    monkeypatch.setattr(jobs, "evaluate", evaluate)

    assert main(["evaluate", "--build", str(build), "--markdown", str(markdown)]) == 1
    evaluate.assert_not_called()
    assert build.read_text() == "synthetic build"


def test_export_run_refuses_to_replace_its_build_database(tmp_path: Path) -> None:
    build = tmp_path / "build.duckdb"
    engine = connect(build, read_only=True)
    try:
        with pytest.raises(ValueError, match="build database"):
            run(engine, build)
    finally:
        engine.dispose()
