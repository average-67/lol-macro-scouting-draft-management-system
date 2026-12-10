from typing import TYPE_CHECKING

from lol_draft import cli
from lol_draft.cli import main
from lol_draft.core import settings

if TYPE_CHECKING:
    from pathlib import Path

    import pytest


def test_serve_default_port() -> None:
    assert cli.parser().parse_args(["serve"]).port == 8100


def test_serve_without_data_exits(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["serve", "--data", str(tmp_path / "missing.duckdb")]) == 1
    assert "export" in capsys.readouterr().err


def test_openapi_check_and_paths_do_not_depend_on_the_cwd(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("LOL_DRAFT_APP_DB")  # the suite points it at nothing
    for cwd in (tmp_path, settings.REPO / "backend"):
        monkeypatch.chdir(cwd)
        assert main(["openapi", "--check"]) == 0
        assert cli.parser().parse_args(["export"]).out == settings.APP_DB
    assert settings.APP_DB == settings.REPO / "backend" / "data" / "app.duckdb"
    assert settings.Settings.from_env().build_db == settings.REPO / ".cache" / "build.duckdb"
