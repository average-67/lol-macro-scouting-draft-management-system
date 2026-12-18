import subprocess
import sys
from typing import TYPE_CHECKING

import pytest

from lol_draft.dao.build_store import known_ids
from lol_draft.dao.engine import connect
from lol_draft.export.leak.payload import Known
from support.grid import build_of, two_team_league

if TYPE_CHECKING:
    from pathlib import Path


@pytest.fixture(scope="module")
def build_path(tmp_path_factory: pytest.TempPathFactory) -> Path:
    grid = two_team_league(tmp_path_factory.mktemp("e2e"))
    build_of(grid).dispose()
    return grid.root / "build.duckdb"


# exported in its own process by the export writer without an evaluation: the real command would
# score the tiny synthetic league, and nine games prove no list, so the export would refuse it
EXPORT = (
    "import sys; from pathlib import Path; from lol_draft.dao.engine import connect;"
    "from lol_draft.export.writer import run; b = connect(Path(sys.argv[1]), read_only=True);"
    "raise SystemExit(1 if run(b, Path(sys.argv[2])).findings else 0)"
)


@pytest.fixture(scope="module")
def app_db(build_path: Path, tmp_path_factory: pytest.TempPathFactory) -> Path:
    out = tmp_path_factory.mktemp("e2e-app") / "app.duckdb"
    subprocess.run([sys.executable, "-c", EXPORT, str(build_path), str(out)], check=True)  # noqa: S603
    return out


# what the leak scan knows of the build: its GRID IDs and handles
@pytest.fixture(scope="module")
def known(build_path: Path) -> Known:
    build = connect(build_path, read_only=True)
    try:
        return Known(*known_ids(build))
    finally:
        build.dispose()
