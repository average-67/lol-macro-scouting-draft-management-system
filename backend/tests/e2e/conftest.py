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


# exported by the real `lol-draft export` in its own process
@pytest.fixture(scope="module")
def app_db(build_path: Path, tmp_path_factory: pytest.TempPathFactory) -> Path:
    out = tmp_path_factory.mktemp("e2e-app") / "app.duckdb"
    command = [sys.executable, "-c", "from lol_draft.cli import main; main()"]
    args = ["export", "--build", str(build_path), "--out", str(out)]
    subprocess.run([*command, *args], check=True)  # noqa: S603
    return out


# what the leak scan knows of the build: its GRID IDs and handles
@pytest.fixture(scope="module")
def known(build_path: Path) -> Known:
    build = connect(build_path, read_only=True)
    try:
        return Known(*known_ids(build))
    finally:
        build.dispose()
