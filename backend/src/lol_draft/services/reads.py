# Reads of the build database kept for one export run, keyed by its connection. Each one is
# registered with `per_run`, so `clear` empties all of them and no list is kept by hand.

from typing import Protocol


class Clearable(Protocol):
    def cache_clear(self) -> None: ...


_READS: list[Clearable] = []


def per_run[C: Clearable](read: C) -> C:
    _READS.append(read)
    return read


def clear() -> None:
    for read in _READS:
        read.cache_clear()
