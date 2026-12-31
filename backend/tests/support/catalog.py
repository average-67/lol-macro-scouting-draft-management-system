from typing import TYPE_CHECKING
from unittest.mock import Mock

from lol_draft.schemas.catalog import Filters, WindowEntry
from lol_draft.schemas.enums import WindowKind
from lol_draft.services.live.catalog import Catalog

if TYPE_CHECKING:
    from collections.abc import Mapping


class StubCatalog(Catalog):
    def __init__(
        self,
        games: Mapping[str, Mapping[str, int]],
        *,
        meta: Mapping[str, str | None] | None = None,
        also: Mapping[str, list[str]] | None = None,
    ) -> None:
        super().__init__(Mock(), Mock(), Mock())
        self._games, self._also = games, also or {}
        self.slugs = frozenset(games)
        self._meta = meta or {
            t: next((w for w in ws if "patches" in w), None) for t, ws in games.items()
        }

    def windows(self, team: str) -> dict[str, frozenset[int]]:
        return {key: frozenset(range(n)) for key, n in self._games[team].items()}

    def filters(self, team: str) -> Filters:
        def entry(key: str) -> WindowEntry:
            return WindowEntry(
                value=key,
                played=self._games[team].get(key, 0),
                kind=WindowKind.range,
                first=None,
                last=None,
                also=self._also.get(key, []),
            )

        meta = self._meta.get(team)
        return Filters(
            seasons=[],
            events=[],
            patches=[],
            leagues=[],
            players=[],
            markers=[],
            windows=[entry(key) for key in self._games[team]],
            meta=entry(meta) if meta else None,
            unavailable=[],
        )
