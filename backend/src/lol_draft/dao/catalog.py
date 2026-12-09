from collections import defaultdict
from dataclasses import dataclass
from functools import cached_property
from typing import TYPE_CHECKING

from sqlalchemy import func, select

from lol_draft.core.errors import NotFound
from lol_draft.core.rules import EXPORT_VERSION
from lol_draft.dao.answers import AnswerDao
from lol_draft.dao.app_schema import catalog_champions, catalog_teams, catalog_windows
from lol_draft.schemas.catalog import ChampionEntry, Filters, HealthOut, TeamEntry
from lol_draft.schemas.enums import ErrorCode, Feature, HealthStatus

if TYPE_CHECKING:
    from sqlalchemy import Engine


@dataclass(frozen=True, slots=True)
class WindowRow:
    key: str  # "all", a season year or an event slug, as in /api/filters
    games: int


# what a request is checked against and the data routes answer: the health facts, the teams, the
# windows each has games in and the champions, as the export stored them; read once, the app
# database never changes while the app runs
class Catalog:
    def __init__(self, engine: Engine) -> None:
        self.answers = AnswerDao(engine)
        self.engine = engine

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

    # a database exported by older code stops here instead of answering wrong
    @cached_property
    def _teams(self) -> list[TeamEntry]:
        if (got := self.answers.manifest("version")) != EXPORT_VERSION:
            msg = (
                f"the app database was exported as version {got}, this code reads version "
                f"{EXPORT_VERSION}: re-run `uv run lol-draft export`"
            )
            raise RuntimeError(msg)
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
    def slugs(self) -> frozenset[str]:
        return frozenset(t.slug for t in self._teams)

    def teams(self) -> list[TeamEntry]:
        return self._teams

    def windows(self, team: str) -> list[WindowRow]:
        return self._windows.get(team, [])

    def games(self, team: str, window: str) -> int:
        return next((w.games for w in self.windows(team) if w.key == window), 0)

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
