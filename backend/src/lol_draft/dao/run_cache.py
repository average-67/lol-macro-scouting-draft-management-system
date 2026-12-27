# `per_run` registers each cache, so `clear` empties all of them.

from typing import TYPE_CHECKING, Protocol

if TYPE_CHECKING:
    from collections.abc import Collection


class Clearable(Protocol):
    def cache_clear(self) -> None: ...


_READS: list[Clearable] = []


def per_run[C: Clearable](read: C) -> C:
    _READS.append(read)
    return read


def clear(keep: Collection[Clearable] = ()) -> None:
    for read in _READS:
        if read not in keep:
            read.cache_clear()
