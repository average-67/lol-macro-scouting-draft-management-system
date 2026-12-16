from typing import TYPE_CHECKING

import pytest

from lol_draft import cli
from lol_draft.core.rules import EXPORT_VERSION
from lol_draft.dao import app_schema
from lol_draft.dao.build_store import write
from lol_draft.dao.catalog import Catalog
from lol_draft.dao.engine import connect
from lol_draft.schemas.enums import HealthStatus

if TYPE_CHECKING:
    from pathlib import Path


def older_export(tmp_path: Path) -> Path:
    out = tmp_path / "app.duckdb"
    manifest = [{"key": "version", "value": EXPORT_VERSION - 1}]
    write({"manifest": manifest}, out, app_schema.metadata)
    return out


def test_an_export_of_older_code_stops_at_the_first_read(tmp_path: Path) -> None:
    catalog = Catalog(connect(older_export(tmp_path), read_only=True))
    with pytest.raises(RuntimeError, match="lol-draft export"):
        catalog.teams()


def test_serve_refuses_an_export_of_older_code(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert cli.main(["serve", "--data", str(older_export(tmp_path))]) == 1
    assert "re-run" in capsys.readouterr().err


def test_health_without_a_manifest_is_no_data(tmp_path: Path) -> None:
    out = tmp_path / "app.duckdb"
    write({}, out, app_schema.metadata)
    health = Catalog(connect(out, read_only=True)).health()
    assert (health.status, health.played) == (HealthStatus.no_data, 0)
