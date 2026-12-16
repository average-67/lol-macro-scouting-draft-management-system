# Reads of the build database kept for one export run, keyed by their arguments (the connection
# first). Each one is registered with `per_run`, so `clear` empties all of them and no list is
# kept by hand. A read of a window is the same for every team, so `end_team` keeps it and drops
# only what a team's own last-N window ("last-10@<team id>") read.

from functools import wraps
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from collections.abc import Callable

_STORES: list[dict[tuple[Any, ...], Any]] = []
TEAM_MARK = "@"


def per_run[**P, R](read: Callable[P, R]) -> Callable[P, R]:
    store: dict[tuple[Any, ...], Any] = {}
    _STORES.append(store)

    @wraps(read)
    def cached(*args: P.args, **kwargs: P.kwargs) -> R:
        key = (*args, *kwargs.items())
        if key not in store:
            store[key] = read(*args, **kwargs)
        return store[key]

    return cached


def clear() -> None:
    for store in _STORES:
        store.clear()


def end_team() -> None:
    for store in _STORES:
        for key in [k for k in store if any(isinstance(a, str) and TEAM_MARK in a for a in k)]:
            del store[key]
