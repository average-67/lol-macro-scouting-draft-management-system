from pathlib import Path
from typing import TYPE_CHECKING

import pytest

from lol_draft.dao import run_cache

if TYPE_CHECKING:
    from collections.abc import Iterator

TESTS = Path(__file__).parent
TIERS = ("unit", "integration", "e2e")


# no test reads the real app database: an app opened without settings finds none
@pytest.fixture(autouse=True, scope="session")
def no_real_app_db(tmp_path_factory: pytest.TempPathFactory) -> Iterator[None]:
    with pytest.MonkeyPatch.context() as mp:
        mp.setenv("LOL_DRAFT_APP_DB", str(tmp_path_factory.mktemp("none") / "app.duckdb"))
        yield


# no test reads the real Open Access folder either
@pytest.fixture(autouse=True, scope="session")
def no_real_open_access(tmp_path_factory: pytest.TempPathFactory) -> Iterator[None]:
    with pytest.MonkeyPatch.context() as mp:
        mp.setenv("GRID_OA_DIR", str(tmp_path_factory.mktemp("none")))
        yield


# the build reads are kept per connection for one export run: no test sees another's
@pytest.fixture(autouse=True)
def fresh_reads() -> Iterator[None]:
    yield
    run_cache.clear()


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    for item in items:
        tier = item.path.relative_to(TESTS).parts[0]  # the top folder, at any depth below it
        if tier in TIERS:
            item.add_marker(getattr(pytest.mark, tier))
