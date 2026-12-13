from collections import Counter
from enum import StrEnum
from functools import cache
from typing import TYPE_CHECKING, NamedTuple

from sqlalchemy import func, or_, select

from lol_draft.core.floor import MIN_GAMES
from lol_draft.core.windows import (
    LAST,
    LAST_SIZES,
    MAX_SPAN,
    META_GAMES,
    MIN_RANGE_GAMES,
    patch_key,
    patch_range,
    patch_version,
    range_key,
    slug,
    window_scope,
)
from lol_draft.dao.build_schema import games
from lol_draft.schemas.catalog import Filters, PatchEntry, ServedWindow, WindowEntry
from lol_draft.schemas.enums import WindowKind
from lol_draft.services.reads import per_run
from lol_draft.services.rows import ALL

if TYPE_CHECKING:
    from sqlalchemy import Connection, Row


def health_facts(conn: Connection) -> dict[str, object]:
    count = conn.execute(select(func.count()).select_from(games)).scalar_one()
    latest = select(games.c.event).order_by(games.c.started_at.desc(), games.c.game).limit(1)
    return {
        "data_cut": conn.execute(latest).scalar_one_or_none() or "",
        "games": count,
    }


def seasons(conn: Connection) -> list[int]:
    query = select(games.c.season).distinct().where(games.c.season.is_not(None))
    return sorted(conn.execute(query).scalars())


def _games(conn: Connection, team: str) -> list[Row]:
    query = (
        select(
            games.c.game,
            games.c.season,
            games.c.event,
            games.c.patch,
            games.c.blue,
            games.c.red,
            games.c.game_number,
        )
        .where(or_(games.c.blue == team, games.c.red == team))
        .order_by(games.c.started_at.desc(), games.c.game_number.desc(), games.c.game)
    )
    return list(conn.execute(query))


# Published game sets: a new set may not differ from one of them by exactly one game.
class Cuts:
    def __init__(self) -> None:
        self.sets: set[frozenset[str]] = set()
        self.one_less: set[frozenset[str]] = set()  # every published set minus one game

    def leaks(self, cut: frozenset[str]) -> bool:
        if cut in self.sets:  # a cut equal to a published one adds nothing to subtract
            return False
        return cut in self.one_less or any(cut - {g} in self.sets for g in cut)

    def add(self, cut: frozenset[str]) -> None:
        if len(cut) >= MIN_GAMES and cut not in self.sets:
            self.sets.add(cut)
            self.one_less |= {cut - {g} for g in cut}


class RangeReason(StrEnum):
    too_few_games = "too_few_games"
    too_long = "too_long"
    one_game_remainder = "one_game_remainder"


class RangeEntry(NamedTuple):
    scope: str
    first: str
    last: str
    value: str  # the key to send: an earlier window's key when both have the same league games
    games: int | None  # None: listing it would give one game back
    available: bool
    reason: RangeReason | None = None


type Served = dict[str, frozenset[str]]  # window key -> the team's games in it


def filters(conn: Connection, team: str) -> Filters:
    return windows_of(conn, team)[0]


# every list newest first: values in the order of their latest game
def windows_of(conn: Connection, team: str) -> tuple[Filters, Served]:
    mine = _games(conn, team)

    def counted(column: str) -> list[tuple[str, int]]:
        counts = Counter(str(getattr(r, column)) for r in mine)
        return [(v, n) for v, n in counts.items() if n >= MIN_GAMES]

    season_entries = [(v, n) for v, n in counted("season")]
    events = counted("event")
    keys = event_slugs(
        [WindowEntry(value=v, games=n, kind=WindowKind.event) for v, n in events],
        {ALL, *(v for v, _ in season_entries)},
    )
    seasons_out = [WindowEntry(value=v, games=n, kind=WindowKind.season) for v, n in season_entries]
    events_out = [WindowEntry(value=v, games=n, kind=WindowKind.event) for v, n in events]
    windows = [WindowEntry(value=ALL, games=len(mine), kind=WindowKind.all), *seasons_out]
    windows += [e.model_copy(update={"value": keys[e.value]}) for e in events_out]
    scopes = [(ALL, frozenset(r.game for r in mine))]
    scopes += [
        (v, frozenset(r.game for r in mine if str(r.season) == v)) for v, _ in season_entries
    ]
    scopes += [(keys[v], frozenset(r.game for r in mine if r.event == v)) for v, _ in events]
    cuts = Cuts()
    for _, whole in scopes:
        for part in _parts(mine, team):
            cuts.add(whole & part)
    meta = _meta(mine, team, cuts)
    served: Served = dict(scopes)
    if meta:
        served[meta.value] = _members(mine, meta.value)
        for part in _parts(mine, team):
            cuts.add(served[meta.value] & part)
    lister = _Ranges(conn, mine, team, scopes)
    ranges = lister.entries(served, cuts)
    last = _last_windows(mine, team, served, cuts)
    taken = {w.value for w in windows} | {meta.value if meta else ""}
    listed, unavailable = _listed(ranges, served, taken)
    windows += listed
    windows += last[0]
    unavailable += last[1]
    windows = [_also(w, lister.aliases) for w in windows]
    named = _also(meta, lister.aliases) if meta else None
    patches = Counter(r.patch for r in mine if r.patch)
    patch_seasons, patch_events = _patch_scopes(mine, season_entries, keys)
    return (
        Filters(
            seasons=seasons_out,
            events=events_out,
            patches=[
                PatchEntry(
                    patch=p,
                    games=n,
                    seasons=sorted(patch_seasons.get(p, set())),
                    events=sorted(patch_events.get(p, set())),
                )
                for p, n in sorted(patches.items(), key=lambda x: patch_version(x[0]))
                if n >= MIN_GAMES
            ],
            windows=[named, *windows] if named else windows,
            meta=named,
            unavailable=unavailable,
        ),
        served,
    )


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


# last-5, -10 and -20: the team's latest games, served unless they would differ by one game from a
# published set or cut; with no more games than N the window would be "all"
def _last_windows(
    mine: list[Row], team: str, served: Served, cuts: Cuts
) -> tuple[list[WindowEntry], list[WindowEntry]]:
    # no matchup or opponent answer over last-N: its opponent cuts are never published
    parts = _parts(mine, team, opponents=False)
    out: tuple[list[WindowEntry], list[WindowEntry]] = ([], [])
    for n in LAST_SIZES:
        if len(mine) <= n:
            continue
        whole = frozenset(r.game for r in mine[:n])
        own = [whole & part for part in parts if len(whole & part) >= MIN_GAMES]
        held = any(cuts.leaks(c) for c in own)
        entry = WindowEntry(value=f"{LAST}{n}", games=n, kind=WindowKind.last)
        out[held].append(entry)
        if not held:
            served[entry.value] = whole
            for c in own:
                cuts.add(c)
    return out


# the served ranges not yet a window of their own, and the ranges that are not served
def _listed(
    ranges: list[RangeEntry], served: Served, taken: set[str]
) -> tuple[list[WindowEntry], list[WindowEntry]]:
    windows, unavailable = [], []
    for r in ranges:
        if r.available and r.value not in taken:
            taken.add(r.value)
            windows.append(WindowEntry(value=r.value, games=len(served[r.value]), kind=_kind(r)))
    for r in ranges:
        if not r.available and r.games is not None and r.value not in taken:
            taken.add(r.value)
            unavailable.append(WindowEntry(value=r.value, games=r.games, kind=_kind(r)))
    return windows, unavailable


def _also(w: WindowEntry, aliases: dict[str, set[str]]) -> ServedWindow:
    also = sorted(aliases.get(w.value, set()) - {w.value})
    return ServedWindow(value=w.value, games=w.games, kind=w.kind, also=also)


def _kind(r: RangeEntry) -> WindowKind:
    scope = window_scope(r.value)
    if scope == ALL:
        return WindowKind.range
    return WindowKind.season_range if scope.isdigit() else WindowKind.event_range


def _members(mine: list[Row], key: str) -> frozenset[str]:
    span = patch_range(key)
    scope = window_scope(key)
    return frozenset(
        r.game
        for r in mine
        if (span is None or (r.patch and span[0] <= patch_version(r.patch) <= span[1]))
        and (scope == ALL or scope in (str(r.season), slug(r.event)))
    )


# every range of the team's played patches inside the scopes (all, each season, each event): in
# order of length, then newest scope and latest patches first, a range is served when it has
# MIN_RANGE_GAMES games, is at most MAX_SPAN played patches long and differs by no game from a
# published set; it is added to `served` and its cuts to `cuts`. A range with the league games of
# an earlier window takes that window's key, answer and status (docs/decisions.md, 9).
class _Ranges:
    def __init__(
        self,
        conn: Connection,
        mine: list[Row],
        team: str,
        scopes: list[tuple[str, frozenset[str]]],
    ) -> None:
        self.mine, self.scopes = mine, scopes
        self.parts = _parts(mine, team)
        self.league = league(conn)
        self.seen: dict[frozenset[str], RangeEntry | str] = {}
        self.shown = Cuts()  # the sets whose count is listed
        self.aliases: dict[str, set[str]] = {}  # a window's key -> the other keys for its games

    def entries(self, served: Served, cuts: Cuts) -> list[RangeEntry]:
        for key, whole in served.items():
            self.seen.setdefault(self.league.games(key), key)
            self.shown.add(whole)
        out = []
        for cand in sorted(self._candidates()):
            whole = _members(self.mine, range_key(*cand[5:]))
            if len(whole) >= MIN_GAMES:  # one game or none: not a window to list
                out.append((cand[2:5], self._entry(cand, whole, (served, cuts))))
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
        published: tuple[Served, Cuts],
    ) -> RangeEntry:
        span, scope, first, last = cand[0], *cand[5:]
        key = range_key(scope, first, last)
        entry = RangeEntry(
            scope=scope, first=first, last=last, value=key, games=len(whole), available=False
        )
        league = self.league.games(key)
        if (canonical := self.seen.get(league)) is not None:
            same = canonical if isinstance(canonical, str) else canonical.value
            if key not in published[0]:  # a key that is a window of its own keeps its answers
                self.aliases.setdefault(same, set()).add(key)
            if isinstance(canonical, str):
                return entry._replace(value=canonical, available=True)
            return canonical._replace(scope=scope, first=first, last=last)
        reason = self._reason(span, whole, published[1])
        if reason is None:
            published[0][key] = whole
            for part in self.parts:
                published[1].add(whole & part)
            self.shown.add(whole)
            entry = entry._replace(available=True)
        else:
            count = None if self.shown.leaks(whole) or published[1].leaks(whole) else len(whole)
            if count:
                self.shown.add(whole)
            entry = entry._replace(reason=reason, games=count)
        self.seen[league] = entry
        return entry

    def _reason(self, span: int, whole: frozenset[str], cuts: Cuts) -> RangeReason | None:
        if span > MAX_SPAN:
            return RangeReason.too_long
        if len(whole) < MIN_RANGE_GAMES:
            return RangeReason.too_few_games
        own = (whole & part for part in self.parts)
        if any(cuts.leaks(c) for c in own if len(c) >= MIN_GAMES):
            return RangeReason.one_game_remainder
        return None


# every team's ranges ask for the league games of the same keys: each key is counted once
class League:
    def __init__(self, rows: list[Row]) -> None:
        self.rows = [
            (r.game, r.patch and patch_version(r.patch), str(r.season), slug(r.event or ""))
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
    return League(
        list(conn.execute(select(games.c.game, games.c.season, games.c.event, games.c.patch)))
    )


# a window's games as its answers cut them: whole, by side, by game of the series and by opponent
# (the matchup's head-to-head games)
def _parts(mine: list[Row], team: str, *, opponents: bool = True) -> list[frozenset[str]]:
    out: dict[object, set[str]] = {"": set()}
    for r in mine:
        opponent = r.red if r.blue == team else r.blue
        keys = ("", ("red", r.red == team), ("number", r.game_number))
        for key in (*keys, ("vs", opponent)) if opponents else keys:
            out.setdefault(key, set()).add(r.game)
    return [frozenset(s) for s in out.values()]


# the team's latest patches until META_GAMES games, widened by a patch while any cut of it and any
# published cut of another window, one inside the other, differ by one game (docs/decisions.md, 4)
def _meta(mine: list[Row], team: str, cuts: Cuts) -> WindowEntry | None:
    played = [r for r in mine if r.patch]
    newest = sorted({r.patch for r in played}, key=patch_version, reverse=True)
    for first in newest:
        low, high = patch_version(first), patch_version(newest[0])
        window_games = frozenset(r.game for r in played if low <= patch_version(r.patch) <= high)
        own = [c for part in _parts(mine, team) if len(c := window_games & part) >= MIN_GAMES]
        if len(window_games) >= META_GAMES and not any(cuts.leaks(c) for c in own):
            return WindowEntry(
                value=patch_key(first, newest[0]), games=len(window_games), kind=WindowKind.meta
            )
    return None


def event_slugs(events: list[WindowEntry], reserved: set[str] | None = None) -> dict[str, str]:
    used = set(reserved or ())
    out = {}
    for event in sorted(events, key=lambda e: e.value):
        base = slug(event.value)
        key, suffix = base, 2
        while key in used:
            key = f"{base}-{suffix}"
            suffix += 1
        out[event.value] = key
        used.add(key)
    return out


def event_games(conn: Connection, team: str) -> Counter[tuple[str, str]]:
    return Counter((str(r.season), r.event) for r in _games(conn, team))
