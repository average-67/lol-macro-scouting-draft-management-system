from collections import Counter
from enum import StrEnum
from functools import cache
from typing import TYPE_CHECKING, Any, NamedTuple

from lol_draft.core.order import ranked
from lol_draft.core.windows import (
    ALL,
    MAX_SPAN,
    META_GAMES,
    MIN_RANGE_GAMES,
    patch_key,
    patch_range,
    patch_version,
    range_key,
    window_scope,
)
from lol_draft.dao.build_reads.kept import (
    game_count,
    game_events,
    latest_event,
    team_game_rows,
    team_players,
)
from lol_draft.dao.build_reads.units import event_window_keys
from lol_draft.dao.run_cache import per_run
from lol_draft.schemas.catalog import Filters, Marker, PatchEntry, ValueGames, WindowEntry
from lol_draft.schemas.enums import MarkerKind, WindowKind

if TYPE_CHECKING:
    from sqlalchemy import Connection, Row


def health_facts(conn: Connection) -> dict[str, object]:
    return {"data_cut": latest_event(conn) or "", "games": game_count(conn)}


class RangeReason(StrEnum):
    too_few_games = "too_few_games"
    too_long = "too_long"


class RangeEntry(NamedTuple):
    scope: str
    first: str
    last: str
    value: str  # the key to send: an earlier window's key when both have the same league games
    games: int
    available: bool
    reason: RangeReason | None = None

    def update(self, **changes: Any) -> RangeEntry:  # noqa: ANN401
        return self._replace(**changes)


type Served = dict[str, frozenset[str]]  # window key -> the team's games in it


def filters(conn: Connection, team: str) -> Filters:
    return windows_of(conn, team)[0]


# a window entry with the dates of its first and last game
class _Dates:
    def __init__(self, mine: list[Row], keys: dict[str, str]) -> None:
        self.mine, self.keys = mine, keys
        self.day = {r.game: r.started_at.date().isoformat() for r in mine if r.started_at}

    def entry(self, value: str, kind: WindowKind, games: frozenset[str]) -> WindowEntry:
        days = sorted(self.day[g] for g in games if g in self.day)
        return WindowEntry(
            value=value,
            played=len(games),
            kind=kind,
            first=days[0] if days else None,
            last=days[-1] if days else None,
        )

    # the games of a key the team has no stored answers for
    def of_key(self, value: str, kind: WindowKind) -> WindowEntry:
        return self.entry(value, kind, _members(self.mine, value, self.keys))


# every list newest first: values in the order of their latest game
def windows_of(conn: Connection, team: str) -> tuple[Filters, Served]:
    mine = team_game_rows(conn, team)

    def counted(column: str) -> list[tuple[str, int]]:
        counts = Counter(str(v) for r in mine if (v := getattr(r, column)) is not None)
        return list(counts.items())

    season_entries = [(v, n) for v, n in counted("season")]
    events = counted("event")
    keys = event_window_keys(conn)
    dates = _Dates(mine, keys)
    in_season = {
        v: frozenset(r.game for r in mine if str(r.season) == v) for v, _ in season_entries
    }
    in_event = {v: frozenset(r.game for r in mine if r.event == v) for v, _ in events}
    seasons_out = [dates.entry(v, WindowKind.season, in_season[v]) for v, _ in season_entries]
    events_out = [dates.entry(v, WindowKind.event, in_event[v]) for v, _ in events]
    windows = [dates.entry(ALL, WindowKind.all, frozenset(r.game for r in mine)), *seasons_out]
    windows += [e.model_copy(update={"value": keys[e.value]}) for e in events_out]
    scopes = [(ALL, frozenset(r.game for r in mine))]
    scopes += [(v, in_season[v]) for v, _ in season_entries]
    scopes += [(keys[v], in_event[v]) for v, _ in events]
    meta = _meta(mine, dates)
    served: Served = dict(scopes)
    if meta:
        served[meta.value] = _members(mine, meta.value, keys)
    lister = _Ranges(conn, mine, scopes, keys)
    ranges = lister.entries(served)
    taken = {w.value for w in windows} | {meta.value if meta else ""}
    listed, unavailable = _listed(ranges, served, taken, dates)
    windows += listed
    windows = [_also(w, lister.aliases) for w in windows]
    named = _also(meta, lister.aliases) if meta else None
    patches = Counter(r.patch for r in mine if r.patch)
    leagues = Counter(r.league for r in mine if r.league).most_common()
    played = team_players(conn, team)
    players = Counter(name for _, name in {(r.game, r.name) for r in played})
    patch_seasons, patch_events = _patch_scopes(
        mine, season_entries, {v: keys[v] for v, _ in events}
    )
    return (
        Filters(
            seasons=seasons_out,
            events=events_out,
            patches=[
                PatchEntry(
                    patch=p,
                    played=n,
                    seasons=sorted(patch_seasons.get(p, set())),
                    events=sorted(patch_events.get(p, set())),
                )
                for p, n in sorted(patches.items(), key=lambda x: patch_version(x[0]))
            ],
            leagues=[ValueGames(value=v, games=n) for v, n in leagues],
            players=[ValueGames(value=v, games=n) for v, n in ranked(players)],
            markers=_markers(mine, played),
            windows=[named, *windows] if named else windows,
            meta=named,
            unavailable=unavailable,
        ),
        served,
    )


# patch changes and new players, by the day of the first game after the change
def _markers(mine: list[Row], played: list[Row]) -> list[Marker]:
    out: list[Marker] = []
    last_patch = None
    for r in reversed(mine):  # oldest first
        if r.patch and r.started_at:
            if last_patch and r.patch != last_patch:
                out.append(
                    Marker(
                        kind=MarkerKind.patch,
                        date_key=r.started_at.date().isoformat(),
                        value=r.patch,
                    )
                )
            last_patch = r.patch
    by_game: dict[str, tuple[str, set[str]]] = {}
    for r in played:
        if r.started_at is None:
            continue
        day, names = by_game.setdefault(r.game, (r.started_at.date().isoformat(), set()))
        names.add(r.name)
    before: set[str] | None = None
    for day, names in by_game.values():
        if before is not None:
            out += [
                Marker(kind=MarkerKind.roster, date_key=day, value=n)
                for n in sorted(names - before)
            ]
        before = names
    return sorted(out, key=lambda m: m.date_key)


def _patch_scopes(
    mine: list[Row], season_entries: list[tuple[str, int]], keys: dict[str, str]
) -> tuple[dict[str, set[str]], dict[str, set[str]]]:
    season_keys = {value for value, _ in season_entries}
    seasons: dict[str, set[str]] = {}
    events: dict[str, set[str]] = {}
    for row in mine:
        if not row.patch:
            continue
        season = str(row.season)
        if season in season_keys:
            seasons.setdefault(row.patch, set()).add(season)
        if row.event in keys:
            events.setdefault(row.patch, set()).add(keys[row.event])
    return seasons, events


# the served ranges not yet a window of their own, and the ranges that are not served
def _listed(
    ranges: list[RangeEntry], served: Served, taken: set[str], dates: _Dates
) -> tuple[list[WindowEntry], list[WindowEntry]]:
    windows, unavailable = [], []
    for r in ranges:
        if r.available and r.value not in taken:
            taken.add(r.value)
            windows.append(dates.entry(r.value, _kind(r), served[r.value]))
    for r in ranges:
        if not r.available and r.value not in taken:
            taken.add(r.value)
            unavailable.append(dates.of_key(r.value, _kind(r)))
    return windows, unavailable


def _also(w: WindowEntry, aliases: dict[str, set[str]]) -> WindowEntry:
    also = sorted(aliases.get(w.value, set()) - {w.value})
    return w.model_copy(update={"also": also})


def _kind(r: RangeEntry) -> WindowKind:
    scope = window_scope(r.value)
    if scope == ALL:
        return WindowKind.range
    return WindowKind.season_range if scope.isdigit() else WindowKind.event_range


def _members(mine: list[Row], key: str, keys: dict[str, str]) -> frozenset[str]:
    span = patch_range(key)
    scope = window_scope(key)
    return frozenset(
        r.game
        for r in mine
        if (span is None or (r.patch and span[0] <= patch_version(r.patch) <= span[1]))
        and (scope == ALL or scope in (str(r.season), keys.get(r.event)))
    )


# the games of neighbouring seasons, and of neighbouring events of one season, that a coach can pick
# together: a patch range serves them only when it holds no other game
def _joined(mine: list[Row]) -> set[frozenset[str]]:
    groups: dict[tuple[str, str], dict[str, list[Row]]] = {}
    for r in mine:
        if r.patch and r.season is not None:
            groups.setdefault(("season", ""), {}).setdefault(str(r.season), []).append(r)
            if r.event:
                groups.setdefault(("event", str(r.season)), {}).setdefault(r.event, []).append(r)
    out = set()
    for parts in groups.values():
        runs = sorted(
            parts.values(), key=lambda rows: min(patch_version(row.patch) for row in rows)
        )
        for i in range(len(runs)):
            for j in range(i + 2, len(runs) + 1):
                out.add(frozenset(r.game for rows in runs[i:j] for r in rows))
    return out


# the patch ranges served for a team: see docs/decisions.md, "Exact windows"
class _Ranges:
    def __init__(
        self,
        conn: Connection,
        mine: list[Row],
        scopes: list[tuple[str, frozenset[str]]],
        keys: dict[str, str],
    ) -> None:
        self.mine, self.scopes, self.keys = mine, scopes, keys
        self.league = league(conn)
        self.seen: dict[frozenset[str], RangeEntry | str] = {}
        self.aliases: dict[str, set[str]] = {}  # a window's key -> the other keys for its games
        self.joined = _joined(mine)

    def entries(self, served: Served) -> list[RangeEntry]:
        for key in served:
            self.seen.setdefault(self.league.games(key), key)
        out = []
        for cand in sorted(self._candidates()):
            whole = _members(self.mine, range_key(*cand[5:]), self.keys)
            if whole:
                out.append((cand[2:5], self._entry(cand, whole, served)))
        return [e for _, e in sorted(out, key=lambda x: x[0])]

    # (span, turn, scope rank, -last, -first, scope, first, last): seasons and events take their
    # turn before "all", so a range inside a season keeps the season's key
    def _candidates(self) -> list[tuple[int, int, int, int, int, str, str, str]]:
        names = [s for s, _ in self.scopes]
        out = []
        for turn, (scope, scope_games) in enumerate([*self.scopes[1:], self.scopes[0]]):
            played = sorted(
                {r.patch for r in self.mine if r.patch and r.game in scope_games},
                key=patch_version,
            )
            out += [
                (j - i + 1, turn, names.index(scope), -j, -i, scope, played[i], played[j])
                for i in range(len(played))
                for j in range(i, len(played))
            ]
        return out

    def _entry(
        self,
        cand: tuple[int, int, int, int, int, str, str, str],
        whole: frozenset[str],
        served: Served,
    ) -> RangeEntry:
        span, scope, first, last = cand[0], *cand[5:]
        key = range_key(scope, first, last)
        entry = RangeEntry(
            scope=scope, first=first, last=last, value=key, games=len(whole), available=False
        )
        counted = self.league.games(key)
        if (canonical := self.seen.get(counted)) is not None:
            same = canonical if isinstance(canonical, str) else canonical.value
            if key not in served:  # a key that is a window of its own keeps its answers
                self.aliases.setdefault(same, set()).add(key)
            if isinstance(canonical, str):
                return entry.update(value=canonical, available=True)
            return canonical.update(scope=scope, first=first, last=last)
        if (reason := self._reason(span, whole)) is None:
            served[key] = whole
            entry = entry.update(available=True)
        else:
            entry = entry.update(reason=reason)
        self.seen[counted] = entry
        return entry

    def _reason(self, span: int, whole: frozenset[str]) -> RangeReason | None:
        if span > MAX_SPAN and whole not in self.joined:
            return RangeReason.too_long
        if len(whole) < MIN_RANGE_GAMES:
            return RangeReason.too_few_games
        return None


# every team's ranges ask for the league games of the same keys: each key is counted once
class League:
    def __init__(self, rows: list[Row], keys: dict[str, str]) -> None:
        self.rows = [
            (r.game, r.patch and patch_version(r.patch), str(r.season), keys.get(r.event, ""))
            for r in rows
        ]
        self.found: dict[str, frozenset[str]] = {}

    def games(self, key: str) -> frozenset[str]:
        if key not in self.found:
            span, scope = patch_range(key), window_scope(key)
            self.found[key] = frozenset(
                game
                for game, version, season, event in self.rows
                if (span is None or (version and span[0] <= version <= span[1]))
                and (scope == ALL or scope in (season, event))
            )
        return self.found[key]


@per_run
@cache
def league(conn: Connection) -> League:
    return League(game_events(conn), event_window_keys(conn))


# the team's latest patches until META_GAMES games
def _meta(mine: list[Row], dates: _Dates) -> WindowEntry | None:
    played = [r for r in mine if r.patch]
    newest = sorted({r.patch for r in played}, key=patch_version, reverse=True)
    for first in newest:
        low, high = patch_version(first), patch_version(newest[0])
        window_games = frozenset(r.game for r in played if low <= patch_version(r.patch) <= high)
        if len(window_games) >= META_GAMES:
            return dates.entry(patch_key(first, newest[0]), WindowKind.meta, window_games)
    return None
