from collections import defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.core.windows import ALL, patch_range, patch_version, window_scope
from lol_draft.dao.reads.games import games
from lol_draft.dao.store import kept

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.core.windows import Version
    from lol_draft.dao.store import Store

type Game = dict[str, Any]


def games_in(played: Iterable[Game], key: str) -> frozenset[int]:
    span, scope = patch_range(key), window_scope(key)
    return frozenset(
        g["game"]
        for g in played
        if (scope == ALL or scope in (str(g["season"]), g["event_key"]))
        and (span is None or (g["patch"] and span[0] <= patch_version(g["patch"]) <= span[1]))
    )


class LeagueGames:
    def __init__(self, played: Iterable[Game]) -> None:
        self._whole: dict[str, int] = defaultdict(int)
        self._by_patch: dict[str, dict[Version, int]] = defaultdict(lambda: defaultdict(int))
        for place, g in enumerate(played):
            for scope in (ALL, str(g["season"]), g["event_key"]):
                self._whole[scope] |= 1 << place
                if g["patch"]:
                    self._by_patch[scope][patch_version(g["patch"])] |= 1 << place

    def mask(self, key: str) -> int:
        span, scope = patch_range(key), window_scope(key)
        if span is None:
            return self._whole[scope]
        found = 0
        for version, mask in self._by_patch[scope].items():
            if span[0] <= version <= span[1]:
                found |= mask
        return found


@kept
def league_games(store: Store) -> LeagueGames:
    return LeagueGames(games(store))
