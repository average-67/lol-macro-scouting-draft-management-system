from dataclasses import dataclass
from typing import TYPE_CHECKING, Any, NamedTuple

from lol_draft.core.windows import MAX_SPAN, MIN_RANGE_GAMES, patch_version, range_key
from lol_draft.services.windows.league import games_in

if TYPE_CHECKING:
    from lol_draft.services.windows.league import LeagueGames

type Game = dict[str, Any]
type Served = dict[str, frozenset[int]]


@dataclass(frozen=True, slots=True)
class RangeEntry:
    key: str
    available: bool


class _Candidate(NamedTuple):
    span: int
    turn: int
    scope_rank: int
    last_rank: int
    first_rank: int
    scope: str
    first: str
    last: str

    @property
    def listing(self) -> tuple[int, int, int]:
        return self.scope_rank, self.last_rank, self.first_rank


def _neighbours(played: list[Game]) -> set[frozenset[int]]:
    groups: dict[tuple[str, str], dict[str, list[Game]]] = {}
    for g in played:
        if g["patch"]:
            season = str(g["season"])
            groups.setdefault(("season", ""), {}).setdefault(season, []).append(g)
            groups.setdefault(("event", season), {}).setdefault(g["event"], []).append(g)
    joined = set()
    for parts in groups.values():
        runs = sorted(parts.values(), key=lambda run: min(patch_version(g["patch"]) for g in run))
        for start in range(len(runs)):
            for end in range(start + 2, len(runs) + 1):
                joined.add(frozenset(g["game"] for run in runs[start:end] for g in run))
    return joined


class PatchRanges:
    def __init__(
        self, league: LeagueGames, played: list[Game], scopes: list[tuple[str, frozenset[int]]]
    ) -> None:
        self.aliases: dict[str, set[str]] = {}
        self._league, self._played, self._scopes = league, played, scopes
        self._seen: dict[int, RangeEntry] = {}
        self._neighbours = _neighbours(played)

    def add_to(self, served: Served) -> list[RangeEntry]:
        for key in served:
            self._seen.setdefault(self._league.mask(key), RangeEntry(key, available=True))
        found = []
        for candidate in sorted(self._candidates()):
            key = range_key(candidate.scope, candidate.first, candidate.last)
            if mine := games_in(self._played, key):
                found.append((candidate.listing, self._entry(candidate.span, key, mine, served)))
        return [entry for _, entry in sorted(found, key=lambda f: f[0])]

    def _candidates(self) -> list[_Candidate]:
        rank = {scope: i for i, (scope, _) in enumerate(self._scopes)}
        whole, *inner = self._scopes
        out = []
        for turn, (scope, inside) in enumerate([*inner, whole]):
            patches = sorted(
                {g["patch"] for g in self._played if g["patch"] and g["game"] in inside},
                key=patch_version,
            )
            out += [
                _Candidate(last - first + 1, turn, rank[scope], -last, -first, scope, *ends)
                for first in range(len(patches))
                for last in range(first, len(patches))
                if (ends := (patches[first], patches[last]))
            ]
        return out

    def _entry(self, span: int, key: str, mine: frozenset[int], served: Served) -> RangeEntry:
        counted = self._league.mask(key)
        if same := self._seen.get(counted):
            if key not in served:
                self.aliases.setdefault(same.key, set()).add(key)
            return same
        available = self._is_served(span, mine)
        if available:
            served[key] = mine
        self._seen[counted] = RangeEntry(key, available=available)
        return self._seen[counted]

    def _is_served(self, span: int, mine: frozenset[int]) -> bool:
        return len(mine) >= MIN_RANGE_GAMES and (span <= MAX_SPAN or mine in self._neighbours)
