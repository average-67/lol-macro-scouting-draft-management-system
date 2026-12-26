from typing import TYPE_CHECKING

import pytest

from lol_draft import cli
from lol_draft.cli import main
from lol_draft.core import settings

if TYPE_CHECKING:
    from pathlib import Path


def test_serve_default_port() -> None:
    assert cli.parser().parse_args(["serve"]).port == 8100


def test_serve_without_data_exits(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["serve", "--data", str(tmp_path / "missing.duckdb")]) == 1
    assert "export" in capsys.readouterr().err


@pytest.mark.parametrize("host", ["0.0.0.0", "::", "192.168.1.5"])  # noqa: S104
def test_serve_beyond_this_machine_needs_a_password(
    host: str, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv("LOL_DRAFT_PASSWORD", raising=False)
    assert main(["serve", "--host", host]) == 1
    assert "LOL_DRAFT_PASSWORD" in capsys.readouterr().err
    monkeypatch.setenv("LOL_DRAFT_PASSWORD", "sky")
    assert main(["serve", "--host", host]) == 1  # no database in the tests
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


def test_open_access_has_no_title_choice_and_names_the_missing_key(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv("LOL_DRAFT_KEY", raising=False)
    monkeypatch.setenv("GRID_OA_DIR", str(tmp_path))
    assert not hasattr(cli.parser().parse_args(["open-access", "status"]), "title")
    assert main(["open-access", "sync"]) == 1
    assert "LOL_DRAFT_KEY" in capsys.readouterr().err
    assert main(["open-access", "status", "--dir", str(tmp_path / "lol")]) == 0
    assert '"states": 0' in capsys.readouterr().out
