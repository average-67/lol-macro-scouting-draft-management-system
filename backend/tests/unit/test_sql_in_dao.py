import ast
from pathlib import Path

from lol_draft import core

SRC = Path(core.__file__).parent.parent
CALLS = {
    "select",
    "execute",
    "text",
    "exec_driver_sql",
    "scalars",
    "scalar",
    "read_database",
    "sql",
    "query",
}
IMPORTED = {"select", "text", "insert", "update", "delete", "func"}
ENGINES = {"sqlalchemy", "duckdb", "polars"}


def _top(module: str) -> str:
    return module.split(".", maxsplit=1)[0]


def _type_checking(tree: ast.AST) -> set[int]:
    return {
        id(n)
        for node in ast.walk(tree)
        if isinstance(node, ast.If) and ast.unparse(node.test).endswith("TYPE_CHECKING")
        for n in ast.walk(node)
    }


def sql_uses(source: str) -> set[str]:
    tree = ast.parse(source)
    skip = _type_checking(tree)
    found = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Call):
            f = node.func
            name = (
                f.id if isinstance(f, ast.Name) else f.attr if isinstance(f, ast.Attribute) else ""
            )
            if name in CALLS:
                found.add(f"{name}()")
        elif id(node) in skip:
            continue
        elif isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
            if _top(node.module) in ENGINES:
                found |= {f"import {a.name}" for a in node.names if a.name in IMPORTED}
                found |= (
                    {f"runtime import {node.module}"}
                    if _top(node.module) != "sqlalchemy"
                    else set()
                )
        elif isinstance(node, ast.Import):
            found |= {f"import {a.name}" for a in node.names if _top(a.name) in ENGINES}
    return found


def service_imports(source: str, package: str = "lol_draft.dao") -> list[str]:
    bad = []
    for node in ast.walk(ast.parse(source)):
        names: list[str] = []
        if isinstance(node, ast.ImportFrom):
            if node.level:  # relative: resolve against the package
                base = package.split(".")[: -node.level + 1 or None]
                module = ".".join([*base, *(node.module.split(".") if node.module else [])])
            else:
                module = node.module or ""
            names = [module, *(f"{module}.{a.name}" for a in node.names)]
        elif isinstance(node, ast.Import):
            names = [a.name for a in node.names]
        bad += [n for n in names if any(n == p or n.startswith(p + ".") for p in LAYERS)]
    return bad


LAYERS = ("lol_draft.services", "lol_draft.export")


def test_no_query_is_built_or_run_outside_dao() -> None:
    outside = [
        (rel, use)
        for path in sorted(SRC.rglob("*.py"))
        if not (rel := path.relative_to(SRC).as_posix()).startswith("dao/")
        for use in sorted(sql_uses(path.read_text()))
    ]
    assert outside == []


def test_dao_imports_no_service() -> None:
    bad = [
        f"{path.name}: {name}"
        for path in (SRC / "dao").rglob("*.py")
        for name in service_imports(path.read_text())
    ]
    assert bad == []


def test_the_checker_fires() -> None:
    assert sql_uses("import sqlalchemy as sa\nsa.select(x)") == {"import sqlalchemy", "select()"}
    assert "import select" in sql_uses("from sqlalchemy import select as q")
    assert sql_uses("conn.exec_driver_sql('x')") == {"exec_driver_sql()"}
    assert sql_uses("import duckdb") == {"import duckdb"}
    assert (
        sql_uses("from typing import TYPE_CHECKING\nif TYPE_CHECKING:\n    import sqlalchemy")
        == set()
    )
    assert service_imports("from ..services import x") == [
        "lol_draft.services",
        "lol_draft.services.x",
    ]
    assert service_imports("from lol_draft import services") == ["lol_draft.services"]
    assert service_imports("import lol_draft.export.writer") == ["lol_draft.export.writer"]
    assert service_imports("from lol_draft.core import x") == []
