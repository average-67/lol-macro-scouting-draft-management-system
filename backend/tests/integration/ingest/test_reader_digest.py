import ast
from pathlib import Path

from lol_draft.ingest.build import READERS

PACKAGE = Path(__file__).parents[3] / "src" / "lol_draft"


def _imports(module: str, found: set[str]) -> None:
    if module in found:
        return
    found.add(module)
    path = PACKAGE / Path(*module.split(".")[1:]).with_suffix(".py")
    tree = ast.parse(path.read_text())
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            imports = [name.name for name in node.names]
        elif isinstance(node, ast.ImportFrom):
            if node.module == "lol_draft.ingest":
                imports = [f"{node.module}.{name.name}" for name in node.names]
            elif node.module and node.module.startswith("lol_draft.ingest."):
                imports = [node.module]
            else:
                continue
        else:
            continue
        for imported in imports:
            if imported.startswith("lol_draft.ingest."):
                imported_path = PACKAGE / Path(*imported.split(".")[1:]).with_suffix(".py")
                if imported_path.is_file():
                    _imports(imported, found)


def test_game_ingest_imports_are_in_reader_digest() -> None:
    found: set[str] = set()
    _imports("lol_draft.ingest.game", found)
    dependencies = {f"{module.removeprefix('lol_draft.').replace('.', '/')}.py" for module in found}
    assert dependencies <= set(READERS)
