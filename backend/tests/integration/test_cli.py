import os
from typing import TYPE_CHECKING

from lol_draft import jobs
from lol_draft.core.evidence import Rate
from lol_draft.dao.engine import connect
from lol_draft.schemas.enums import EvalKind, Scope, Unit
from lol_draft.schemas.reference import EvalRow, Evaluation

if TYPE_CHECKING:
    from pathlib import Path

    import pytest
    from sqlalchemy import Engine

ROW = EvalRow(
    season=2026,
    kind=EvalKind.pick_in_list,
    phase=1,
    scope=Scope.all,
    shown=5,
    hit=Rate(x=3, n=4, unit=Unit.steps),
    league=None,
)


def test_export_reuses_the_evaluation_until_the_build_changes(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    runs: list[Engine] = []

    def evaluate(build: Engine) -> Evaluation:
        runs.append(build)
        return Evaluation(rows=[ROW], by_step=[])

    monkeypatch.setattr(jobs, "evaluate", evaluate)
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
