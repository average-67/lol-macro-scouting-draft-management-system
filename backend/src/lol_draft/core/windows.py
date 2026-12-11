import re
import unicodedata


def slug(name: str) -> str:
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain.lower()).strip("-")


# The draft follows the patch: the team's latest patches until 10 games predicted its next picks
# and bans better than its season, its event, one patch or all history (docs/decisions.md, 6).
META_GAMES = 10
PATCHES = "patches-"

type Version = tuple[int, ...]


def patch_version(patch: str) -> Version:
    return tuple(int(part) for part in patch.split(".") if part.isdigit())


def patch_key(first: str, last: str) -> str:
    return f"{PATCHES}{first}-{last}"


# the first and last patch of a window key such as "patches-16.2-16.10"; None for other keys
def patch_range(key: str) -> tuple[Version, Version] | None:
    if not key.startswith(PATCHES):
        return None
    first, _, last = key.removeprefix(PATCHES).partition("-")
    return patch_version(first), patch_version(last)


# a window key in words for the sheet: "patch 16.2", "patches 16.2 to 16.10", "all games"
def window_label(key: str) -> str:
    if key == "all":
        return "all games"
    if not key.startswith(PATCHES):
        return key
    first, _, last = key.removeprefix(PATCHES).partition("-")
    return f"patch {first}" if first == last else f"patches {first} to {last}"
