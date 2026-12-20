from collections import Counter, defaultdict
from dataclasses import dataclass
from functools import cached_property
from typing import TYPE_CHECKING

from sqlalchemy import func, select

from lol_draft.core.draft import ROLES
from lol_draft.core.errors import NotFound
from lol_draft.core.order import ranked
from lol_draft.core.part import WHOLE, Part
from lol_draft.core.rules import EXPORT_VERSION
from lol_draft.core.windows import PATCHES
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
    HealthOut,
    OpponentEntry,
    SideEntry,
    SliceEntry,
    TeamEntry,
    ValueEntry,
)
from lol_draft.schemas.enums import ErrorCode, Feature, HealthStatus, Side
from lol_draft.schemas.presence import ChampionPresenceOut, PresenceEntry

if TYPE_CHECKING:
    from sqlalchemy import Engine


MIN_VALUE_GAMES = 2  # a value of fewer games is not listed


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
        return [self._entry(r["slug"], r["name"], dict(r)) for r in rows]

    def _entry(self, slug: str, name: str, row: dict[str, object]) -> TeamEntry:
        profile = self.profiles.team(slug)
        tag = profile.pop("tag") or initials(name)
        return TeamEntry.model_validate(row | profile | {"tag": tag})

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

    def filter_values(self, team: str, window: str | None = None, games: int = 0) -> Filters:
        if team not in self.slugs:
            raise NotFound(ErrorCode.team_not_found, team=team)
        found = self.answers.find(Feature.filters, team_key(team))
        if found is None:  # an export always writes it: this app database is broken
            raise NotFound(ErrorCode.not_found, path=f"/api/teams/{team}/filters")
        out = Filters.model_validate(found)
        return out if window is None else out.model_copy(update=self._cuts(team, window, games))

    # what each filter answers in one window, read off the stored answers, so a listed value never
    # gives 404 or 422
    def _cuts(self, team: str, window: str, games: int) -> dict[str, object]:
        habits = self.answers.of_window(Feature.habits, team, window)
        slices = {s: p for o, s, p in habits if not o and isinstance(p, dict)}
        macro = self.answers.of_window(Feature.objectives, team, window)
        opponents = []
        for opponent, _, body in self.answers.of_window(Feature.matchup, team, window):
            met = (body or {}).get("head_to_head") if isinstance(body, dict) else None
            games = met["games"]["total"] if met else 0
            opponents.append(OpponentEntry(team=opponent, played=games))
        return {
            "window": window,
            "games": games,
            "opponents": [o for o in opponents if o.team],
            "sides": [
                SideEntry(value=s, played=slices[Part(side=s).key]["record"]["games"]["total"])
                for s in Side
                if Part(side=s).key in slices
                and (not macro or any(k == Part(side=s).key for o, k, _ in macro if not o))
            ],
            "slices": [
                SliceEntry(
                    value=k, played=slices[Part(game_number=k).key]["record"]["games"]["total"]
                )
                for k in range(1, 6)
                if Part(game_number=k).key in slices
            ],
            **self._values(team, window),
        }

    def _values(self, team: str, window: str) -> dict[str, list[ValueEntry]]:
        whole = next(
            (
                p
                for o, k, p in self.answers.of_window(Feature.players, team, window)
                if not o and k == WHOLE.key and isinstance(p, dict)
            ),
            {},
        )
        people = [*whole.get("players", []), *whole.get("also_played", [])]
        count: dict[str, Counter[str]] = {
            "players": Counter(),
            "champions": Counter(),
            "roles": Counter(),
        }
        for p in people:
            count["players"][p["name"]] += p["played"]["count"]
            if p["role"]:
                count["roles"][p["role"]] += p["played"]["count"]
            for c in p["champions"]:
                count["champions"][c["champion"]] += c["games"]["count"]
        order = {r: i for i, r in enumerate(ROLES)}
        out = {
            k: [ValueEntry(value=v, played=n) for v, n in ranked(c) if n >= MIN_VALUE_GAMES]
            for k, c in count.items()
        }
        out["roles"].sort(key=lambda e: order[e.value])
        return out


def initials(name: str) -> str:
    words = [w for w in name.replace("(", " ").split() if w[0].isalnum()]
    return ("".join(w[0] for w in words[:3]) if len(words) > 1 else name[:3]).upper()
