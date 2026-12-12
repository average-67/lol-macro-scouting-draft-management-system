from collections import defaultdict
from dataclasses import dataclass
from functools import cached_property
from typing import TYPE_CHECKING

from sqlalchemy import func, select

from lol_draft.core.errors import NotFound
from lol_draft.core.rules import EXPORT_VERSION
from lol_draft.core.windows import PATCHES
from lol_draft.dao.answers import AnswerDao
from lol_draft.dao.app_schema import (
    catalog_champions,
    catalog_teams,
    catalog_windows,
    window_aliases,
)
from lol_draft.schemas.catalog import ChampionEntry, Filters, HealthOut, TeamEntry
from lol_draft.schemas.enums import ErrorCode, Feature, HealthStatus

if TYPE_CHECKING:
    from sqlalchemy import Engine


@dataclass(frozen=True, slots=True)
class WindowRow:
    key: str  # "all", a season year or an event slug, as in /api/filters
    games: int


# The app database never changes while the app runs, so catalog entries can be cached.
class Catalog:
    def __init__(self, engine: Engine) -> None:
        self.answers = AnswerDao(engine)
        self.engine = engine

    def check_export_version(self, *, allow_missing: bool = False) -> None:
        got = self.answers.manifest("version")
        if got == EXPORT_VERSION or (got is None and allow_missing):
            return
        msg = (
            f"the app database was exported as version {got}, this code reads version "
            f"{EXPORT_VERSION}: re-run `uv run lol-draft export`"
        )
        raise RuntimeError(msg)

    def health(self) -> HealthOut:
        version = self.answers.manifest("version")
        if version is None:
            return HealthOut(
                status=HealthStatus.no_data, data_cut="", teams=0, games=0, export_version=""
            )
        games = int(str(self.answers.manifest("games")))
        return HealthOut(
            status=HealthStatus.ok if games else HealthStatus.no_data,
            data_cut=str(self.answers.manifest("data_cut")),
            teams=int(str(self.answers.manifest("teams"))),
            games=games,
            export_version=str(version),
        )

    @cached_property
    def _teams(self) -> list[TeamEntry]:
        self.check_export_version()
        query = select(catalog_teams).order_by(
            func.lower(catalog_teams.c.name), catalog_teams.c.slug
        )
        with self.engine.connect() as db:
            return [TeamEntry.model_validate(dict(r)) for r in db.execute(query).mappings()]

    @cached_property
    def _windows(self) -> dict[str, list[WindowRow]]:
        out: dict[str, list[WindowRow]] = defaultdict(list)
        query = select(catalog_windows).order_by(catalog_windows.c.team, catalog_windows.c.window)
        with self.engine.connect() as db:
            for team, window, games in db.execute(query):
                out[team].append(WindowRow(window, games))
        return out

    @cached_property
    def _aliases(self) -> dict[tuple[str, str], str]:
        with self.engine.connect() as db:
            return {(t, a): w for t, a, w in db.execute(select(window_aliases))}

    @cached_property
    def slugs(self) -> frozenset[str]:
        return frozenset(t.slug for t in self._teams)

    def teams(self) -> list[TeamEntry]:
        return self._teams

    def windows(self, team: str) -> list[WindowRow]:
        return self._windows.get(team, [])

    # the window whose answers a key reads: the key itself, or the window it is another name for
    def resolve(self, team: str, window: str) -> str:
        return self._aliases.get((team, window), window)

    def games(self, team: str, window: str) -> int:
        return next((w.games for w in self.windows(team) if w.key == window), 0)

    # the team's meta window; with no stored filters, its first patch range
    def meta(self, team: str) -> str | None:
        found = self.answers.get(Feature.filters, team=team)
        if found is None:
            return next((w.key for w in self.windows(team) if w.key.startswith(PATCHES)), None)
        meta = Filters.model_validate(found).meta
        return meta.value if meta else None

    def shares_window(self, team: str, opponent: str, window: str) -> bool:
        return self.games(team, window) > 0 and self.games(opponent, window) > 0

    def champions(self) -> list[ChampionEntry]:
        query = select(catalog_champions).order_by(catalog_champions.c.name)
        with self.engine.connect() as db:
            return [ChampionEntry.model_validate(dict(r)) for r in db.execute(query).mappings()]

    def filter_values(self, team: str) -> Filters:
        if team not in self.slugs:
            raise NotFound(ErrorCode.team_not_found, team=team)
        found = self.answers.get(Feature.filters, team=team)
        if found is None:  # an export always writes it: this app database is broken
            raise NotFound(ErrorCode.not_found, path=f"/api/teams/{team}/filters")
        return Filters.model_validate(found)
