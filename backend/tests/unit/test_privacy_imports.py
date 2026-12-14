import ast
import subprocess
import sys
from pathlib import Path

from lol_draft import export

ROOT = Path(export.__file__).parent


def _imports(path: Path) -> list[str]:
    names = []
    for node in ast.walk(ast.parse(path.read_text())):
        if isinstance(node, ast.ImportFrom) and node.module:
            assert node.level == 0, f"relative import in {path.name}"
            names += [node.module, *(f"{node.module}.{a.name}" for a in node.names)]
        elif isinstance(node, ast.Import):
            names += [a.name for a in node.names]
    return names


def _importing(folder: str, prefix: str) -> list[str]:
    return [
        f"{path.name}: {name}"
        for path in (ROOT / folder).glob("*.py")
        for name in _imports(path)
        if name.startswith(prefix)
    ]


def test_the_scan_never_imports_the_writer_repairs() -> None:
    assert _importing("leak", "lol_draft.export.privacy.settle") == []


def test_the_relations_and_repairs_never_import_the_scan() -> None:
    assert _importing("privacy", "lol_draft.export.leak") == []


def test_the_writer_imports_no_private_name_of_the_privacy_or_scan_modules() -> None:
    private = [
        name
        for name in _imports(ROOT / "writer.py")
        if name.startswith(("lol_draft.export.privacy", "lol_draft.export.leak"))
        and name.rsplit(".", 1)[-1].startswith("_")
    ]
    assert private == []


def test_the_relations_never_import_the_repairs_or_the_writer() -> None:
    found = [
        n
        for name in ("relations.py", "cells.py")
        for n in _imports(ROOT / "privacy" / name)
        if n.startswith(("lol_draft.export.privacy.settle", "lol_draft.export.writer"))
    ]
    assert not found


def test_importing_the_scan_loads_no_repairs() -> None:
    code = (
        "import sys, lol_draft.export.leak.scan, lol_draft.export.leak.payload, "
        "lol_draft.export.leak.remainders; "
        "sys.exit('lol_draft.export.privacy.settle' in sys.modules)"
    )
    assert subprocess.run([sys.executable, "-I", "-c", code], check=False).returncode == 0  # noqa: S603
