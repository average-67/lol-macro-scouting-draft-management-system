from typing import TYPE_CHECKING

import psycopg
import pytest

from fake_files import CHAMPIONS
from grid_loader.read import champions
from lookout_database import throwaway

if TYPE_CHECKING:
    from collections.abc import Iterator


@pytest.fixture(scope="session")
def server() -> Iterator[str]:
    with throwaway.server() as url:
        yield url


@pytest.fixture
def url(server: str, monkeypatch: pytest.MonkeyPatch) -> Iterator[str]:
    monkeypatch.setattr(champions, "newest", lambda: CHAMPIONS)
    with throwaway.database(server) as url:
        yield url


@pytest.fixture
def db(url: str) -> Iterator[psycopg.Connection]:
    with psycopg.connect(url, autocommit=True) as connection:
        yield connection
