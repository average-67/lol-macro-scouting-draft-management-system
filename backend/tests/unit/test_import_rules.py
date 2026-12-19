import ast
from pathlib import Path

from lol_draft import core

SRC = Path(core.__file__).parent.parent
COMMANDS = {"ingest", "export", "evaluate", "api", "mcp", "openaccess"}
SHARED = {"core", "dao", "schemas", "services"}
# (importing module, imported package): the reason is the one line beside it
ALLOWED: set[tuple[str, str]] = set()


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


def _modules(owner: str) -> list[tuple[str, str]]:
    found = []
    for path in (SRC / owner).rglob("*.py"):
        for node in ast.walk(ast.parse(path.read_text())):
            if isinstance(node, ast.ImportFrom) and node.module:
                names = [node.module, *(f"{node.module}.{a.name}" for a in node.names)]
            elif isinstance(node, ast.Import):
                names = [a.name for a in node.names]
            else:
                continue
            found += [
                (path.relative_to(SRC).as_posix(), n) for n in names if n.startswith("lol_draft.")
            ]
    return found


def _outside(owner: str, allowed: tuple[str, ...]) -> list[str]:
    return sorted(
        f"{rel} imports {name}"
        for rel, name in _modules(owner)
        if name.split(".")[1] != owner and not name.startswith(allowed)
    )


# core and schemas.enums, schemas.base are the base layer
def test_core_imports_only_the_base_schemas() -> None:
    assert _outside("core", ("lol_draft.schemas.enums", "lol_draft.schemas.base")) == []


def test_schemas_import_only_core() -> None:
    assert _outside("schemas", ("lol_draft.core",)) == []


def test_dao_imports_no_service_or_command() -> None:
    assert _outside("dao", ("lol_draft.core", "lol_draft.schemas")) == []


def test_services_import_no_command() -> None:
    assert _outside("services", ("lol_draft.core", "lol_draft.schemas", "lol_draft.dao")) == []


def test_only_the_settings_module_reads_the_environment() -> None:
    found = []
    for path in SRC.rglob("*.py"):
        rel = path.relative_to(SRC).as_posix()
        for node in ast.walk(ast.parse(path.read_text())):
            from_os = isinstance(node, ast.ImportFrom) and node.module == "os"
            reads = from_os and any(a.name in {"environ", "getenv"} for a in node.names)
            if rel != "core/settings.py" and (
                reads or (isinstance(node, ast.Attribute) and node.attr in {"environ", "getenv"})
            ):
                found.append(rel)
    assert found == []
