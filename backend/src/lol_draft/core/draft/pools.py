from collections import Counter, defaultdict
from dataclasses import dataclass
from typing import TYPE_CHECKING, Literal

if TYPE_CHECKING:
    from collections.abc import Iterable, Sequence

from lol_draft.core.rules import POOL_HALF_LIFE, POOL_SCORE

type Kind = Literal["pick", "ban"]
type Slot = Literal["A", "B"]

PLAYER_GAMES = 80
HALF_LIFE = 10.0
SHOWN_GAMES = 20
DRAFT_LEAGUE_GAMES = 60
META_WEIGHT = 16.0
TEAM_GAMES = 15
PRESENCE_WEIGHT = 0.4
RECENCY = ((0, 10), (10, SHOWN_GAMES), (SHOWN_GAMES, 40), (40, PLAYER_GAMES))


class Pool:
    __slots__ = ("_played", "_scores")

    def __init__(self) -> None:
        self._played = 0
        self._scores: defaultdict[str, float] = defaultdict(float)

    def add(self, champion: str) -> None:
        self._played += 1
        self._scores[champion] += self._weight()

    def comfort(self) -> set[str]:
        needed = (POOL_SCORE - 1e-9) * self._weight()
        return {champion for champion, score in self._scores.items() if score >= needed}

    def _weight(self) -> float:
        return 2.0 ** (self._played / POOL_HALF_LIFE)


def decayed_pool(champions: Iterable[str]) -> set[str]:
    pool = Pool()
    for champion in champions:
        pool.add(champion)
    return pool.comfort()


def comfort_pools(plays: Iterable[tuple[str, str | None]]) -> dict[str, set[str]]:
    pools: defaultdict[str, Pool] = defaultdict(Pool)
    for who, champion in plays:
        if champion is not None:
            pools[who].add(champion)
    return {who: comfort for who, pool in pools.items() if (comfort := pool.comfort())}


def presence_of(
    role_meta: dict[str, Counter[str]], banned: Counter[str], games: int
) -> dict[str, dict[str, float]]:
    main: dict[str, tuple[str, int]] = {}
    for role, picks in role_meta.items():
        for c, k in picks.items():
            if k > main.get(c, ("", 0))[1]:
                main[c] = (role, k)
    out: dict[str, dict[str, float]] = defaultdict(dict)
    for c, k in banned.items():
        if c in main:
            out[main[c][0]][c] = k / max(1, games)
    return out


@dataclass(frozen=True, slots=True)
class League:
    role_meta: dict[str, Counter[str]]
    games: int
    presence: dict[str, dict[str, float]]


def rates_of(
    own: dict[str, float], total: float, role: str, gone: frozenset[str], league: League
) -> dict[str, float]:
    meta = league.role_meta.get(role, Counter())
    games = max(1, league.games)
    out = {}
    for c in set(own) | set(meta):
        if c not in gone:
            out[c] = (own.get(c, 0.0) + META_WEIGHT * meta[c] / games) / (total + META_WEIGHT)
    for c, p in league.presence.get(role, {}).items():
        if c not in gone:
            out[c] = out.get(c, 0.0) + PRESENCE_WEIGHT * p
    return out


_BUCKET_OF_AGE = [
    next((i for i, (lo, hi) in enumerate(RECENCY) if lo <= age < hi), None)
    for age in range(max(hi for _, hi in RECENCY))
]


def bucket_counts(history: Sequence[str]) -> dict[str, list[int]]:
    out: dict[str, list[int]] = defaultdict(lambda: [0] * len(RECENCY))
    for bucket, champion in zip(_BUCKET_OF_AGE, reversed(history), strict=False):
        if bucket is not None:
            out[champion][bucket] += 1
    return dict(out)


def pooled(counts: dict[str, list[int]], games: int) -> tuple[dict[str, float], float]:
    weights = bucket_weights(games)
    own = {c: sum(k * w for k, (_, w) in zip(ks, weights, strict=True)) for c, ks in counts.items()}
    return own, sum(n * w for n, w in weights)


def bucket_weights(games: int) -> list[tuple[int, float]]:
    out = []
    for lo, hi in RECENCY:
        ages = range(lo, min(hi, games))
        mean = sum(0.5 ** (a / HALF_LIFE) for a in ages) / len(ages) if ages else 0.0
        out.append((len(ages), mean))
    return out


@dataclass(frozen=True, slots=True)
class Step:
    seq: int
    kind: Kind
    slot: Slot
    phase: int


_PLAN = "bA1 bB1 bA1 bB1 bA1 bB1 pA1 pB1 pB1 pA1 pA1 pB1 bB2 bA2 bB2 bA2 pB2 pA2 pA2 pB2"
_KINDS: dict[str, Kind] = {"b": "ban", "p": "pick"}
_SLOTS: dict[str, Slot] = {"A": "A", "B": "B"}


def _steps() -> tuple[Step, ...]:
    return tuple(
        Step(i, _KINDS[code[0]], _SLOTS[code[1]], int(code[2]))
        for i, code in enumerate(_PLAN.split(), 1)
    )


ORDER: tuple[Step, ...] = _steps()
ROLES: tuple[str, ...] = ("top", "jungle", "mid", "bot", "support")
FLEX_SHARE = 0.1
