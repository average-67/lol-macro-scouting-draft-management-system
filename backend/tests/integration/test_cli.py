import os
from datetime import date
from typing import TYPE_CHECKING
from unittest.mock import Mock

import pytest

from lol_draft import jobs
from lol_draft.cli import main
from lol_draft.core.evidence import Evidence, Share
from lol_draft.dao.build_reads.sources import Sources
from lol_draft.dao.engine import connect
from lol_draft.evaluate.draft_score import Report
from lol_draft.evaluate.evaluation import Suite
from lol_draft.export.writer import run
from lol_draft.schemas.enums import CheckKey, EvalKind, Scope
from lol_draft.schemas.evaluation import EvalRow, Evaluation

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
    hit=Share(count=3, total=4),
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

    def run_suite(engine: Engine, *_: int) -> Suite:
        runs.append(engine)
        return Suite(Evaluation(rows=[ROW], by_step=[]), Report(), [], None)

    monkeypatch.setattr(jobs, "run_suite", run_suite)
    table = tmp_path / "build.duckdb"
    table.write_bytes(b"")
    cache = jobs.evaluation_path(table)
    build = connect(table, read_only=True)  # never opened: the evaluation is replaced

    def cached() -> Evaluation:
        return jobs.cached_evaluation(table, build)

    cached()
    assert cached().rows == [ROW]
    assert len(runs) == 1
    later = cache.stat().st_mtime + 10
    os.utime(table, (later, later))
    cached()
    assert len(runs) == 2
    # under another scope the same database is evaluated again
    os.utime(table, (0, 0))
    cached()
    assert len(runs) == 2
    monkeypatch.setattr(Sources, "since", date(2026, 1, 1))
    cached()
    assert len(runs) == 3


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
    evaluate = Mock()
    monkeypatch.setattr(jobs, "run_suite", evaluate)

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
