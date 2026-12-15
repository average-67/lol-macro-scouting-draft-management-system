import re
import unicodedata
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Iterable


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


# "last-5", "last-10", "last-20": a team's latest games; with an opponent, the latest games of
# both. The export reads one as "last-10@<team id>" (the window and the team in one string for the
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


# "2026~patches-16.2-16.10" -> ("2026", "patches-16.2-16.10"); a key without a scope -> (key, "")
def split_scope(key: str) -> tuple[str, str]:
    scope, _, patches = key.partition(SCOPE_SEP)
    return scope, patches


# "last-10" and a team id -> "last-10@<team id>"; with an opponent too, "last-10@<team>@<opponent>":
# the latest games of each, and no league baseline
def team_last_key(window: str, *teams: str) -> str:
    return TEAM_SEP.join((window, *teams))


def split_team_last(key: str) -> tuple[str, list[str]]:
    window, *teams = key.split(TEAM_SEP)
    return window, teams


# one key per distinct event of the build, the same for every team and the league baseline: its
# slug, numbered when two events share one (the number goes before a trailing season year: the
# leak relations read the season from the key's last part); never a reserved key
def event_keys(events: Iterable[str], reserved: Iterable[str]) -> dict[str, str]:
    used = set(reserved)
    out = {}
    for event in sorted(set(events)):
        base = slug(event)
        head, _, year = base.rpartition("-")
        key, suffix = base, 2
        while key in used:
            key = (
                f"{head}-{suffix}-{year}".strip("-")
                if re.fullmatch(r"20\d\d", year)
                else f"{base}-{suffix}"
            )
            suffix += 1
        out[event] = key
        used.add(key)
    return out
