import re
from collections import Counter
from datetime import UTC, datetime
from functools import cached_property
from typing import TYPE_CHECKING

from lol_draft.core.draft.pools import FLEX_SHARE, ROLES
from lol_draft.core.errors import NotFound
from lol_draft.core.windows import ALL, is_patch_window, patch_range, window_scope
from lol_draft.dao.reads.games import (
    champion_names,
    champion_presence,
    games,
    latest_event,
    planned_matches,
    player_places,
    tracked_teams,
)
from lol_draft.schemas.catalog import (
    ChampionEntry,
    FiltersOut,
    HealthOut,
    PlannedMatch,
    PlannedTeam,
    PlayerPlacesOut,
    TeamEntry,
    ValueGames,
)
from lol_draft.schemas.champions.presence import ChampionPresenceOut, PresenceEntry
from lol_draft.schemas.enums import ErrorCode, HealthStatus, Role, WindowKind
from lol_draft.schemas.window import Window
from lol_draft.services.live.teams import team_entries
from lol_draft.services.matches.rows import team_games
from lol_draft.services.windows import team_windows

if TYPE_CHECKING:
    from lol_draft.dao.store import Store
    from lol_draft.schemas.catalog import Filters
    from lol_draft.services.draft.lists.counters import Counters
    from lol_draft.services.live.logos import Logos

PLACES_SOURCE = "Leaguepedia (CC BY-SA 3.0)"

ICON_KEYS = {
    "Bel'Veth": "Belveth",
    "Cho'Gath": "Chogath",
    "Kai'Sa": "Kaisa",
    "Kha'Zix": "Khazix",
    "LeBlanc": "Leblanc",
    "Nunu & Willump": "Nunu",
    "Renata Glasc": "Renata",
    "Vel'Koz": "Velkoz",
    "Wukong": "MonkeyKing",
}


def icon_key(champion: str) -> str:
    return ICON_KEYS.get(champion, re.sub(r"[^A-Za-z0-9]", "", champion))


def roles_of(picks: dict[str, int], usual: str | None) -> list[Role]:
    total = sum(picks.values())
    often = [
        Role(role)
        for role, k in sorted(picks.items(), key=lambda p: (-p[1], p[0]))
        if k / total > FLEX_SHARE
    ]
    return often or ([Role(usual)] if usual else [])


def _range_kind(scope: str) -> WindowKind:
    if scope == ALL:
        return WindowKind.range
    return WindowKind.season_range if scope.isdigit() else WindowKind.event_range


class Catalog:
    def __init__(self, store: Store, counters: Counters, logos: Logos) -> None:
        self._logos = logos
        self._store, self._counters = store, counters

    @cached_property
    def slugs(self) -> frozenset[str]:
        return frozenset(tracked_teams(self._store))

    @cached_property
    def teams(self) -> list[TeamEntry]:
        return team_entries(self._store, self._logos)

    def planned(self) -> list[PlannedMatch]:
        now = datetime.now(UTC)
        return [
            PlannedMatch(
                starts_at=m["started_at"],
                league=m["league"],
                teams=[PlannedTeam(slug=m[t], name=m[f"{t}_name"]) for t in ("team_1", "team_2")],
                best_of=m["best_of"],
            )
            for m in planned_matches(self._store)
            if m["started_at"] > now and self.slugs & {m["team_1"], m["team_2"]}
        ]

    @cached_property
    def places(self) -> PlayerPlacesOut:
        return PlayerPlacesOut(source=PLACES_SOURCE, players=player_places(self._store))

    @cached_property
    def champions(self) -> list[ChampionEntry]:
        meta, usual = self._counters.role_meta(), self._counters.usual_roles()
        return [
            ChampionEntry(
                name=name,
                icon=icon_key(name),
                roles=roles_of(
                    {role: k for role in ROLES if (k := meta[role][name])}, usual.get(name)
                ),
            )
            for name in champion_names(self._store)
        ]

    def health(self) -> HealthOut:
        played = len(games(self._store))
        return HealthOut(
            status=HealthStatus.ok if played else HealthStatus.no_data,
            data_cut=latest_event(self._store) or "",
            teams=len(self.slugs),
            played=played,
        )

    def windows(self, team: str) -> dict[str, frozenset[int]]:
        return team_windows(self._store, team).served

    def filters(self, team: str) -> Filters:
        return team_windows(self._store, team).filters

    def canonical(self, team: str, window: str) -> str:
        if window in self.windows(team):
            return window
        return next((w.value for w in self.filters(team).windows if window in w.also), window)

    def games(self, team: str, window: str) -> int:
        return len(self.windows(team).get(window, ()))

    def meta(self, team: str) -> str | None:
        meta = self.filters(team).meta
        return meta.value if meta else None

    def shares_window(self, team: str, opponent: str, window: str) -> bool:
        theirs = self.canonical(opponent, window)
        return self.games(team, window) > 0 and self.games(opponent, theirs) > 0

    def window(self, team: str, key: str) -> Window:
        scope, span = window_scope(key), patch_range(key)
        if key == ALL:
            kind = WindowKind.all
        elif key == self.meta(team):
            kind = WindowKind.meta
        elif is_patch_window(key):
            kind = _range_kind(scope)
        else:
            kind = WindowKind.season if key.isdigit() else WindowKind.event
        in_event = not (scope.isdigit() or scope == ALL)
        return Window(
            key=key,
            kind=kind,
            season=scope if scope.isdigit() else None,
            event=self._event_names(team).get(scope, scope) if in_event else None,
            patches=[".".join(map(str, version)) for version in span] if span else [],
        )

    def _event_names(self, team: str) -> dict[str, str]:
        found = self.filters(team)
        keys = [w.value for w in found.windows if w.kind == WindowKind.event]
        return dict(zip(keys, (e.value for e in found.events), strict=True))

    def presence(self, league: str | None, patch: str | None) -> ChampionPresenceOut:
        every = champion_presence(self._store)
        if league is not None and all(r["league"] != league for r in every):
            raise NotFound(ErrorCode.league_not_found, league=league)
        rows = [r for r in every if league in (None, r["league"]) and patch in (None, r["patch"])]
        if not rows:
            asked = {"league": league, "patch": patch}
            raise NotFound(ErrorCode.no_games_in_window, **{k: v for k, v in asked.items() if v})
        picked: Counter[str] = Counter()
        banned: Counter[str] = Counter()
        for r in rows:
            picked[r["champion"]] += r["picked"]
            banned[r["champion"]] += r["banned"]
        played = {(r["league"], r["patch"]): r["games"] for r in rows}
        return ChampionPresenceOut(
            league=league,
            patch=patch,
            games=sum(played.values()),
            champions=[
                PresenceEntry(champion=c, picked=picked[c], banned=banned[c])
                for c in sorted({r["champion"] for r in rows})
            ],
        )

    def filter_values(self, team: str, window: Window) -> FiltersOut:
        found = self.filters(team)
        keys = {key for w in found.windows for key in (w.value, *w.also)}
        return FiltersOut(
            window=window,
            games=self.games(team, window.key),
            seasons=[ValueGames(value=w.value, games=w.played) for w in found.seasons],
            events=[
                ValueGames(value=w.value, games=w.played)
                for w in found.windows
                if w.kind == WindowKind.event
            ],
            patches=[ValueGames(value=p.patch, games=p.played) for p in found.patches],
            leagues=found.leagues,
            players=found.players,
            markers=found.markers,
            ranges=sorted(key for key in keys if is_patch_window(key)),
            opponents=self._opponents(team, window.key),
        )

    def _opponents(self, team: str, window: str) -> list[ValueGames]:
        met = Counter(r.opponent for r in team_games(self._store, window) if r.team == team)
        return [
            ValueGames(value=other, games=met[other])
            for other in sorted(self.slugs - {team})
            if self.shares_window(team, other, window)
        ]
