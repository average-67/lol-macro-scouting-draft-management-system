import re
import unicodedata
from functools import cache


def slug(name: str) -> str:
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain.lower()).strip("-")


META_GAMES = 10
ALL = "all"
PATCHES = "patches-"
MIN_RANGE_GAMES = 10
MAX_SPAN = 3

type Version = tuple[int, ...]


@cache
def patch_version(patch: str) -> Version:
    return tuple(int(part) for part in patch.split(".") if part.isdigit())


def patch_key(first: str, last: str) -> str:
    return f"{PATCHES}{first}-{last}"


SEP = "~"


def range_key(scope: str, first: str, last: str) -> str:
    key = patch_key(first, last)
    return key if scope == "all" else f"{scope}{SEP}{key}"


def window_scope(key: str) -> str:
    return key.partition(SEP)[0] if SEP in key else "all" if is_patch_window(key) else key


def is_patch_window(key: str) -> bool:
    return key.rpartition(SEP)[2].startswith(PATCHES)


def patch_range(key: str) -> tuple[Version, Version] | None:
    if not is_patch_window(key):
        return None
    first, _, last = key.rpartition(SEP)[2].removeprefix(PATCHES).partition("-")
    return patch_version(first), patch_version(last)


def split_scope(key: str) -> tuple[str, str]:
    scope, _, patches = key.partition(SEP)
    return scope, patches
