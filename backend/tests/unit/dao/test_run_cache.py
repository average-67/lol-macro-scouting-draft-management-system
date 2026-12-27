from functools import cache
from typing import TYPE_CHECKING

from lol_draft.dao import run_cache

if TYPE_CHECKING:
    import pytest


def test_clear_empties_every_read_but_the_kept_ones(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(run_cache, "_READS", [])
    kept = run_cache.per_run(cache(object))
    dropped = run_cache.per_run(cache(object))
    before = kept(), dropped()
    run_cache.clear(keep=(kept,))
    assert kept() is before[0]
    assert dropped() is not before[1]
    run_cache.clear()
    assert kept() is not before[0]
