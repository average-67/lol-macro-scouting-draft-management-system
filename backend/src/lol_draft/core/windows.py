import re
import unicodedata


def slug(name: str) -> str:
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain.lower()).strip("-")


# The draft follows the patch: the team's latest patches until 10 games predicted its next picks
# and bans better than its season, its event, one patch or all history (docs/decisions.md, 6).
META_GAMES = 10
ALL = "all"
PATCHES = "patches-"
# Exact patch ranges are stored only inside a season or event of the team, from MIN_RANGE_GAMES
# games and over at most MAX_SPAN of the team's played patches: the export size cap
# (docs/decisions.md, 9).
MIN_RANGE_GAMES = 10
MAX_SPAN = 3

type Version = tuple[int, ...]


def patch_version(patch: str) -> Version:
    return tuple(int(part) for part in patch.split(".") if part.isdigit())


def patch_key(first: str, last: str) -> str:
    return f"{PATCHES}{first}-{last}"


# a window key: "all", a season year, an event slug, or a patch range, bare ("patches-16.2-16.10",
# every season) or inside a season or an event ("2026~patches-16.2-16.10"); "~" is URL-safe and
# never in a slug
SCOPE_SEP = "~"


# "last-5", "last-10", "last-20": a team's latest games, for the routes that take no opponent. The
# export reads one as "last-10@<team id>" (the window and the team in one string for the
# services); the league baseline is the latest season those games fall in.
LAST = "last-"
LAST_SIZES = (5, 10, 20)
TEAM_SEP = "@"


def last_n(key: str) -> int | None:
    n = key.removeprefix(LAST)
    return int(n) if key.startswith(LAST) and n.isdigit() and int(n) in LAST_SIZES else None


def is_last(key: str) -> bool:
    return last_n(key) is not None


def is_derived(key: str) -> bool:
    return is_range(key) or is_last(key)


def range_key(scope: str, first: str, last: str) -> str:
    key = patch_key(first, last)
    return key if scope == "all" else f"{scope}{SCOPE_SEP}{key}"


def window_scope(key: str) -> str:
    return key.partition(SCOPE_SEP)[0] if SCOPE_SEP in key else "all" if is_range(key) else key


def is_range(key: str) -> bool:
    return key.rpartition(SCOPE_SEP)[2].startswith(PATCHES)


# the first and last patch of a window key such as "patches-16.2-16.10"; None for other keys
def patch_range(key: str) -> tuple[Version, Version] | None:
    if not is_range(key):
        return None
    first, _, last = key.rpartition(SCOPE_SEP)[2].removeprefix(PATCHES).partition("-")
    return patch_version(first), patch_version(last)


# a window key in words for the sheet: "patch 16.2", "patches 16.2 to 16.10", "all games"
def window_label(key: str) -> str:
    if key == "all":
        return "all games"
    if n := last_n(key):
        return f"last {n} games"
    if not is_range(key):
        return key
    first, _, last = key.rpartition(SCOPE_SEP)[2].removeprefix(PATCHES).partition("-")
    label = f"patch {first}" if first == last else f"patches {first} to {last}"
    scope = window_scope(key)
    return label if scope == "all" else f"{scope}, {label}"
