import ast
from pathlib import Path

from lol_draft import core

SRC = Path(core.__file__).parent.parent
COMMANDS = {"ingest", "export", "evaluate", "api"}
SHARED = {"core", "dao", "schemas", "services"}
# (importing module, imported package): the reason is the one line beside it
ALLOWED = {
    # the walk-forward scores the same draft counters the export writes
    ("evaluate/evaluation.py", "export"),
}


def _imported_packages(path: Path) -> set[str]:
    found = set()
    for node in ast.walk(ast.parse(path.read_text())):
        if isinstance(node, ast.ImportFrom) and node.module:
            names = [node.module]
        elif isinstance(node, ast.Import):
            names = [a.name for a in node.names]
        else:
            continue
        for name in names:
            parts = name.split(".")
            if parts[0] == "lol_draft" and len(parts) > 1:
                found.add(parts[1])
    return found


def _violations(owners: set[str], forbidden: set[str]) -> list[str]:
    return sorted(
        f"{rel} imports {package}"
        for owner in owners
        for path in (SRC / owner).rglob("*.py")
        for rel in [path.relative_to(SRC).as_posix()]
        for package in _imported_packages(path) & forbidden
        if package != owner and (rel, package) not in ALLOWED
    )


def test_command_packages_never_import_each_other() -> None:
    assert _violations(COMMANDS, COMMANDS) == []


def test_shared_packages_import_no_command_package() -> None:
    assert _violations(SHARED, COMMANDS) == []


def test_every_exception_is_still_used() -> None:
    used = {
        (path.relative_to(SRC).as_posix(), package)
        for owner in COMMANDS
        for path in (SRC / owner).rglob("*.py")
        for package in _imported_packages(path)
    }
    assert used >= ALLOWED
