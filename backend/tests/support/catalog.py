from typing import TYPE_CHECKING
from unittest.mock import Mock

from lol_draft.schemas.window import Window
from lol_draft.services.live.catalog import Catalog

if TYPE_CHECKING:
    from collections.abc import Mapping


class StubCatalog(Catalog):
    def __init__(self, games: Mapping[str, Mapping[str, int]]) -> None:
        super().__init__(Mock(), Mock(), Mock())
        self._games = games
        self.slugs = frozenset(games)

    def has_window(self, team: str, window: str) -> bool:
        return window in self._games[team]

    def games(self, team: str, window: str) -> int:
        return self._games[team].get(window, 0)

    def window(self, team: str, key: str) -> Window:
        assert self.has_window(team, key)
        return Window(key=key)
