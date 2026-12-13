import ast
from pathlib import Path

from lol_draft import core

SRC = Path(core.__file__).parent.parent
CALLS = {"select", "execute", "text"}
# (file relative to src/lol_draft, call) -> why it may sit outside dao/
ALLOWED: dict[tuple[str, str], str] = {
    ("export/role_accuracy.py", "text"): "a report method named text(), no SQL",
}


def _calls(path: Path) -> list[str]:
    found = []
    for node in ast.walk(ast.parse(path.read_text())):
        if isinstance(node, ast.Call):
            f = node.func
            name = (
                f.id if isinstance(f, ast.Name) else f.attr if isinstance(f, ast.Attribute) else ""
            )
            if name in CALLS:
                found.append(name)
    return found


def test_no_query_is_built_or_run_outside_dao() -> None:
    outside = [
        (rel, name)
        for path in sorted(SRC.rglob("*.py"))
        if (rel := path.relative_to(SRC).as_posix()) and not rel.startswith("dao/")
        for name in set(_calls(path))
        if (rel, name) not in ALLOWED
    ]
    assert outside == []


def test_dao_imports_no_service() -> None:
    bad = [
        path.name
        for path in (SRC / "dao").glob("*.py")
        for node in ast.walk(ast.parse(path.read_text()))
        if isinstance(node, ast.ImportFrom)
        and (node.module or "").startswith(("lol_draft.services", "lol_draft.export"))
    ]
    assert bad == []
