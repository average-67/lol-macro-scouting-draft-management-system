from collections import defaultdict
from dataclasses import dataclass
from functools import cached_property
from typing import TYPE_CHECKING

from sqlalchemy import func, select

from lol_draft.core.errors import NotFound
from lol_draft.core.rules import EXPORT_VERSION
from lol_draft.core.windows import ALL, PATCHES, is_last, is_range, patch_range, window_scope
from lol_draft.dao.answers import AnswerDao, team_key
from lol_draft.dao.app_schema import (
    catalog_champions,
    catalog_teams,
    catalog_windows,
    champion_presence,
    window_aliases,
)
from lol_draft.dao.profiles import Profiles
from lol_draft.schemas.catalog import (
    ChampionEntry,
    Filters,
    FiltersOut,
    HealthOut,
    TeamEntry,
    TeamRow,
    ValueGames,
)
from lol_draft.schemas.enums import ErrorCode, Feature, HealthStatus, WindowKind
from lol_draft.schemas.presence import ChampionPresenceOut, PresenceEntry
from lol_draft.schemas.window import Window

if TYPE_CHECKING:
    from sqlalchemy import Engine


# first and last day of the months GRID undercounts Control Ward placements (2026-01 to 2026-06)
WARD_GAP = ("2026-01-01", "2026-06-30")


@dataclass(frozen=True, slots=True)
class WindowRow:
    key: str  # "all", a season year or an event slug, as in /api/filters
    games: int


# The app database never changes while the app runs, so catalog entries can be cached.
class Catalog:
    def __init__(self, engine: Engine, profiles: Profiles | None = None) -> None:
        self.answers = AnswerDao(engine)
        self.profiles = profiles or Profiles()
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
                status=HealthStatus.no_data, data_cut="", teams=0, played=0, export_version=""
            )
        games = int(str(self.answers.manifest("games")))
        return HealthOut(
            status=HealthStatus.ok if games else HealthStatus.no_data,
            data_cut=str(self.answers.manifest("data_cut")),
            teams=int(str(self.answers.manifest("teams"))),
            played=games,
            export_version=str(version),
        )

    @cached_property
    def _teams(self) -> list[TeamEntry]:
        self.check_export_version()
        query = select(catalog_teams).order_by(
            func.lower(catalog_teams.c.name), catalog_teams.c.slug
        )
        with self.engine.connect() as db:
            rows = db.execute(query).mappings().all()
        return [self._entry(TeamRow.model_validate(dict(r))) for r in rows]

    def _entry(self, row: TeamRow) -> TeamEntry:
        profile = self.profiles.team(row.slug)
        keep = ("country", "region", "colour", "logo")
        return TeamEntry(
            slug=row.slug, name=row.name, games=row.played, **{k: profile[k] for k in keep}
        )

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

    # every table read here, read now: the first request then reads none
    def warm(self) -> None:
        _ = self._teams, self._windows, self._aliases, self.slugs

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
        found = self.answers.find(Feature.filters, team_key(team))
        if found is None:
            return next((w.key for w in self.windows(team) if w.key.startswith(PATCHES)), None)
        meta = Filters.model_validate(found).meta
        return meta.value if meta else None

    # the window by name: kind from the key, the event name and the meta key from the stored filters
    # (a team without them, as in a bare test database, keeps the event slug and has no meta)
    def window(self, team: str, key: str) -> Window:
        found = self.answers.find(Feature.filters, team_key(team))
        stored = Filters.model_validate(found) if found is not None else None
        slugs = [w.value for w in stored.windows if w.kind == WindowKind.event] if stored else []
        names = dict(zip(slugs, (e.value for e in stored.events), strict=False)) if stored else {}
        scope = window_scope(key)
        span = patch_range(key)
        if key == ALL:
            kind = WindowKind.all
        elif is_last(key):
            kind = WindowKind.last
        elif stored and stored.meta and stored.meta.value == key:
            kind = WindowKind.meta
        elif is_range(key):
            kind = (
                WindowKind.range
                if scope == ALL
                else WindowKind.season_range
                if scope.isdigit()
                else WindowKind.event_range
            )
        else:
            kind = WindowKind.season if key.isdigit() else WindowKind.event
        season = scope if scope.isdigit() else None
        event = None if season or scope == ALL or is_last(key) or kind == WindowKind.meta else scope
        return Window(
            key=key,
            kind=kind,
            season=season,
            event=names.get(event, event) if event else None,
            patches=[".".join(map(str, v)) for v in span] if span else [],
        )

    # a window whose games all fall in the months the ward placements were undercounted
    def in_ward_gap(self, team: str, key: str) -> bool:
        found = self.answers.find(Feature.filters, team_key(team))
        if found is None:
            return False
        entry = next((w for w in Filters.model_validate(found).windows if w.value == key), None)
        return bool(
            entry
            and entry.first
            and entry.last
            and WARD_GAP[0] <= entry.first
            and entry.last <= WARD_GAP[1]
        )

    def shares_window(self, team: str, opponent: str, window: str) -> bool:
        return self.games(team, window) > 0 and self.games(opponent, window) > 0

    def champions(self) -> list[ChampionEntry]:
        query = select(catalog_champions).order_by(catalog_champions.c.name)
        with self.engine.connect() as db:
            return [ChampionEntry.model_validate(dict(r)) for r in db.execute(query).mappings()]

    # league-wide picks and bans of one league and patch; None for either: all of them
    def presence(self, league: str | None, patch: str | None) -> ChampionPresenceOut:
        query = select(champion_presence).order_by(
            champion_presence.c.league, champion_presence.c.patch, champion_presence.c.champion
        )
        with self.engine.connect() as db:
            rows = db.execute(query).mappings().all()
        if league is not None and league not in {r["league"] for r in rows}:
            raise NotFound(ErrorCode.league_not_found, league=league)
        rows = [r for r in rows if league in (None, r["league"]) and patch in (None, r["patch"])]
        if not rows:
            params = {k: v for k, v in {"league": league, "patch": patch}.items() if v}
            raise NotFound(ErrorCode.no_games_in_window, **params)
        by_champion: dict[str, list[int]] = defaultdict(lambda: [0, 0])
        for r in rows:
            by_champion[r["champion"]][0] += r["picked"]
            by_champion[r["champion"]][1] += r["banned"]
        played = {(r["league"], r["patch"]): r["games"] for r in rows}
        return ChampionPresenceOut(
            league=league,
            patch=patch,
            games=sum(played.values()),
            champions=[
                PresenceEntry(champion=c, picked=p, banned=b)
                for c, (p, b) in sorted(by_champion.items())
            ],
        )

    def filter_values(
        self, team: str, window: str, games: int, named: Window | None = None
    ) -> FiltersOut:
        if team not in self.slugs:
            raise NotFound(ErrorCode.team_not_found, team=team)
        found = self.answers.find(Feature.filters, team_key(team))
        if found is None:  # an export always writes it: this app database is broken
            raise NotFound(ErrorCode.not_found, path=f"/api/teams/{team}/filters")
        stored = Filters.model_validate(found)
        return FiltersOut(
            window=named or self.window(team, window),
            games=games,
            seasons=[ValueGames(value=w.value, games=w.played) for w in stored.seasons],
            # the stored event entries carry the event name; the `window` key is in `windows`
            events=[
                ValueGames(value=w.value, games=w.played)
                for w in stored.windows
                if w.kind == WindowKind.event
            ],
            patches=[ValueGames(value=p.patch, games=p.played) for p in stored.patches],
            leagues=stored.leagues,
            markers=stored.markers,
            opponents=self._opponents(team, window),
        )

    # the teams a matchup is stored for in the window, so a listed one never gives 422
    def _opponents(self, team: str, window: str) -> list[ValueGames]:
        out = []
        for opponent, _, body in self.answers.of_window(Feature.matchup, team, window):
            met = body.get("head_to_head") if isinstance(body, dict) else None
            if opponent:
                out.append(ValueGames(value=opponent, games=met["games"]["total"] if met else 0))
        return out
