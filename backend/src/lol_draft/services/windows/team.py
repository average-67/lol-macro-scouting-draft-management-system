from collections import Counter, defaultdict
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from lol_draft.core.numbers.order import ranked
from lol_draft.core.windows import ALL, META_GAMES, patch_key, patch_version, window_scope
from lol_draft.dao.reads.games import games_of
from lol_draft.dao.store import kept
from lol_draft.schemas.catalog import Filters, PatchEntry, ValueGames, WindowEntry
from lol_draft.schemas.enums import WindowKind
from lol_draft.services.matches.rows import player_rows_by
from lol_draft.services.windows.league import games_in, league_games
from lol_draft.services.windows.markers import markers
from lol_draft.services.windows.ranges import PatchRanges, Served

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

type Row = dict[str, Any]


@dataclass(frozen=True, slots=True)
class TeamWindows:
    filters: Filters
    served: Served


class _Entries:
    def __init__(self, played: list[Row]) -> None:
        self._played = played
        self._day = {g["game"]: g["started_at"].date().isoformat() for g in played}

    def of_games(self, key: str, kind: WindowKind, games: frozenset[int]) -> WindowEntry:
        days = sorted(self._day[g] for g in games)
        return WindowEntry(
            value=key,
            played=len(games),
            kind=kind,
            first=days[0] if days else None,
            last=days[-1] if days else None,
        )

    def of_key(self, key: str, kind: WindowKind) -> WindowEntry:
        return self.of_games(key, kind, games_in(self._played, key))


def _by_value(played: list[Row], column: str) -> dict[str, frozenset[int]]:
    found: dict[str, list[int]] = defaultdict(list)
    for g in played:
        found[str(g[column])].append(g["game"])
    return {value: frozenset(games) for value, games in found.items()}


def _range_kind(key: str) -> WindowKind:
    scope = window_scope(key)
    if scope == ALL:
        return WindowKind.range
    return WindowKind.season_range if scope.isdigit() else WindowKind.event_range


def _meta(played: list[Row], entries: _Entries) -> WindowEntry | None:
    newest = sorted({g["patch"] for g in played if g["patch"]}, key=patch_version, reverse=True)
    for first in newest:
        key = patch_key(first, newest[0])
        games = games_in(played, key)
        if len(games) >= META_GAMES:
            return entries.of_games(key, WindowKind.meta, games)
    return None


def _patches(played: list[Row]) -> list[PatchEntry]:
    by_patch: dict[str, list[Row]] = defaultdict(list)
    for g in played:
        if g["patch"]:
            by_patch[g["patch"]].append(g)
    return [
        PatchEntry(
            patch=patch,
            played=len(by_patch[patch]),
            seasons=sorted({str(g["season"]) for g in by_patch[patch]}),
            events=sorted({g["event_key"] for g in by_patch[patch]}),
        )
        for patch in sorted(by_patch, key=patch_version)
    ]


@kept
def team_windows(store: Store, team: str) -> TeamWindows:
    played = games_of(store)[team][::-1]
    seats = player_rows_by(store, ALL, "team")[team]
    entries = _Entries(played)
    everything = frozenset(g["game"] for g in played)
    seasons, events = _by_value(played, "season"), _by_value(played, "event_key")
    event_names = {g["event_key"]: g["event"] for g in played}
    season_entries = [entries.of_games(k, WindowKind.season, g) for k, g in seasons.items()]
    event_entries = [entries.of_games(k, WindowKind.event, g) for k, g in events.items()]
    windows = [entries.of_games(ALL, WindowKind.all, everything), *season_entries, *event_entries]

    scopes = [(ALL, everything), *seasons.items(), *events.items()]
    served: Served = dict(scopes)
    meta = _meta(played, entries)
    if meta:
        served[meta.value] = games_in(played, meta.value)
    ranges = PatchRanges(league_games(store), played, scopes)
    unavailable = []
    listed = {w.value for w in windows} | ({meta.value} if meta else set())
    for r in sorted(ranges.add_to(served), key=lambda added: not added.available):
        if r.key in listed:
            continue
        listed.add(r.key)
        (windows if r.available else unavailable).append(entries.of_key(r.key, _range_kind(r.key)))

    def with_aliases(w: WindowEntry) -> WindowEntry:
        return w.model_copy(update={"also": sorted(ranges.aliases.get(w.value, set()) - {w.value})})

    named = with_aliases(meta) if meta else None
    windows = [with_aliases(w) for w in windows]
    leagues = Counter(g["league"] for g in played).most_common()
    players = Counter(name for _, name in {(s["game"], s["name"]) for s in seats})
    return TeamWindows(
        Filters(
            seasons=season_entries,
            events=[e.model_copy(update={"value": event_names[e.value]}) for e in event_entries],
            patches=_patches(played),
            leagues=[ValueGames(value=v, games=n) for v, n in leagues],
            players=[ValueGames(value=v, games=n) for v, n in ranked(players)],
            markers=markers(played[::-1], seats),
            windows=[named, *windows] if named else windows,
            meta=named,
            unavailable=unavailable,
        ),
        served,
    )
