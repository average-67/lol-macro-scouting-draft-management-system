# Reads of the build database kept for one export run, keyed by their arguments (the connection
# first). Each one is registered with `per_run`, so `clear` empties all of them and no list is
# kept by hand.

from functools import wraps
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from collections.abc import Callable

_STORES: list[dict[tuple[Any, ...], Any]] = []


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
