# Only aggregates may ship: no GRID files, IDs or fine map cells (docs/decisions.md).

# Only aggregates may ship: no GRID files, IDs or fine map cells (docs/decisions.md).

import os
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING

from lol_draft.dao import app_schema, run_cache
from lol_draft.dao.build_store import known_ids, write
from lol_draft.dao.engine import connect
from lol_draft.export.exporter import Exporter
from lol_draft.export.leak.payload import Finding, Known
from lol_draft.export.leak.scan import scan
from lol_draft.export.phase import phase

if TYPE_CHECKING:
    from sqlalchemy import Engine

    from lol_draft.schemas.evaluation import Evaluation


@dataclass(frozen=True, slots=True)
class Manifest:
    answers: int
    rows: dict[str, int]  # count per app table
    issues: tuple[Finding, ...]

    @property
    def findings(self) -> int:
        return len(self.issues)


def same_output(build: Path, out: Path) -> bool:
    return build.resolve() == out.resolve() or (
        build.exists() and out.exists() and build.samefile(out)
    )


# written beside `out` and moved into place only when the leak scan finds nothing, so a leaking
# database never sits where a deploy would pick it up
def run(
    build: Engine, out: Path, evaluation: Evaluation | None = None, workers: int = 1
) -> Manifest:
    if build.url.database and same_output(Path(build.url.database), out):
        msg = "export output must not replace the build database"
        raise ValueError(msg)
    out.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(prefix=f".{out.name}.", suffix=".tmp", dir=out.parent)
    tmp = Path(name)
    os.close(fd)
    try:
        tmp.unlink()  # DuckDB creates its own database file.
        known = Known(*known_ids(build))
        with phase("rows"), build.connect() as conn:
            try:
                found = Exporter(conn, evaluation)
                answers = found.rows_of(workers)
            finally:
                run_cache.clear()
        with phase("write"):
            counts = write(answers, tmp, app_schema.metadata)
        answers.clear()  # the scan reads the written file; the rows would stay held beside it
        app = connect(tmp, read_only=True)
        try:
            with phase("scan"):
                issues = scan(app, known, workers)
        finally:
            app.dispose()
        if not issues:
            tmp.replace(out)
        return Manifest(answers=counts["answers"], rows=counts, issues=tuple(issues))
    finally:
        tmp.unlink(missing_ok=True)
