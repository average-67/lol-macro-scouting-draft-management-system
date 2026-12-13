import multiprocessing
from concurrent.futures import ProcessPoolExecutor

from support.modules import loaded_after, loaded_under

COMMANDS = ("lol_draft.ingest", "lol_draft.export", "lol_draft.evaluate")
HEAVY = ("polars", "numpy", "sklearn", "pandas", "pyarrow", "uvicorn")


# in a fresh interpreter: this one has imported the whole test suite
def test_app_import_is_slim() -> None:
    fresh = multiprocessing.get_context("spawn")
    with ProcessPoolExecutor(max_workers=1, mp_context=fresh) as pool:
        assert pool.submit(loaded_after, "lol_draft.api.app", HEAVY).result() == []
    with ProcessPoolExecutor(max_workers=1, mp_context=fresh) as pool:
        assert pool.submit(loaded_after, "lol_draft.cli", HEAVY).result() == []


def test_serving_loads_no_command_package() -> None:
    fresh = multiprocessing.get_context("spawn")
    for module in ("lol_draft.api.app", "lol_draft.cli"):
        with ProcessPoolExecutor(max_workers=1, mp_context=fresh) as pool:
            assert pool.submit(loaded_under, module, COMMANDS).result() == []
