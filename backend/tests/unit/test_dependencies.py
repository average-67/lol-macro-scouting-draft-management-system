import tomllib

from lol_draft.core.settings import BACKEND


def test_direct_starlette_import_has_a_declared_dependency() -> None:
    project = tomllib.loads((BACKEND / "pyproject.toml").read_text(encoding="utf-8"))
    assert any(dep.startswith("starlette>=") for dep in project["project"]["dependencies"])
