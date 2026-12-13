# run in a fresh interpreter (a spawned process), so stdlib imports only
import importlib
import sys


# which of `names` are loaded once `module` is imported
def loaded_after(module: str, names: tuple[str, ...]) -> list[str]:
    importlib.import_module(module)
    return sorted(n for n in names if n in sys.modules)


# which loaded modules start with one of `prefixes` once `module` is imported
def loaded_under(module: str, prefixes: tuple[str, ...]) -> list[str]:
    importlib.import_module(module)
    return sorted(n for n in sys.modules if n.startswith(prefixes))
