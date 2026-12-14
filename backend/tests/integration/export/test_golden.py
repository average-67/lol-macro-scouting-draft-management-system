import hashlib
import json
from typing import TYPE_CHECKING

from lol_draft.dao.app import AppDao
from lol_draft.dao.engine import connect
from lol_draft.export.writer import run
from support.grid import build_of, two_team_league

if TYPE_CHECKING:
    from pathlib import Path

# sha256 of the whole exported app database of the synthetic league (every table, rows in
# canonical order, payloads unpacked). It changes only with a deliberate EXPORT_VERSION change.
GOLDEN = "73306ddf1c27e89201fe9801adced2762fca7baf4a65d3af56a1bb561f310c7e"


def _digest(app_db: Path) -> str:
    app = connect(app_db, read_only=True)
    try:
        tables = dict(AppDao(app).tables())
    finally:
        app.dispose()
    dump = {
        name: sorted(json.dumps(r, sort_keys=True) for r in rows)
        for name, rows in sorted(tables.items())
    }
    return hashlib.sha256(json.dumps(dump, sort_keys=True).encode()).hexdigest()


def test_the_export_of_the_synthetic_league_is_unchanged(tmp_path: Path) -> None:
    engine = build_of(two_team_league(tmp_path / "build"))
    manifest = run(engine, tmp_path / "app.duckdb", workers=1)
    assert manifest.findings == 0
    assert _digest(tmp_path / "app.duckdb") == GOLDEN
