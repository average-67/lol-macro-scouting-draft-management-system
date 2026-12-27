# Settings chosen on 2025 H2, scored on 2026 games.

from collections import Counter, defaultdict
from dataclasses import dataclass
from typing import TYPE_CHECKING, Literal

if TYPE_CHECKING:
    from collections.abc import Iterable, Sequence

from lol_draft.core.rules import POOL_HALF_LIFE, POOL_SCORE

type Kind = Literal["pick", "ban"]
type Slot = Literal["A", "B"]

PLAYER_GAMES = 80
HALF_LIFE = 10.0  # games
SHOWN_GAMES = 20  # the player's games counted in the shown x/n
DRAFT_LEAGUE_GAMES = 60  # league games the draft lists count, not the meta window (core/windows.py)
META_WEIGHT = 16.0  # games' worth of role meta added to a player's own games
TEAM_GAMES = 15
RECENT_HALF_LIFE = 5.0  # games, the team's phase-1 bans
PRESENCE_WEIGHT = 0.4
# game ages (newest 0) the stored player pool is counted in; an exact half-life weight per game
# would give back each game's position
RECENCY = ((0, 10), (10, SHOWN_GAMES), (SHOWN_GAMES, 40), (40, PLAYER_GAMES))


# champions of a player's games (oldest first) with a decayed score of POOL_SCORE or more; the
# caller hands in only games before the day asked about
def decayed_pool(champions: Sequence[str]) -> set[str]:
    score: defaultdict[str, float] = defaultdict(float)
    last = len(champions) - 1
    for i, c in enumerate(champions):
        score[c] += 0.5 ** ((last - i) / POOL_HALF_LIFE)
    return {c for c, v in score.items() if v >= POOL_SCORE - 1e-9}


# each player's decayed pool from (player, champion) rows, oldest first: the one builder behind
# the players' pools, the ledger and the matchup's empty pools; a player with no pool is left out
def comfort_pools(plays: Iterable[tuple[str, str | None]]) -> dict[str, set[str]]:
    history: defaultdict[str, list[str]] = defaultdict(list)
    for who, champion in plays:
        if champion is not None:
            history[who].append(champion)
    return {who: pool for who, h in history.items() if (pool := decayed_pool(h))}


# a champion's league ban rate, credited to its main role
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


# own weighted games padded with the role's league picks, plus the league's ban presence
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


# the first recency bucket holding each age; ages past the last bucket are not listed
_BUCKET_OF_AGE = [
    next((i for i, (lo, hi) in enumerate(RECENCY) if lo <= age < hi), None)
    for age in range(max(hi for _, hi in RECENCY))
]


# a player's champions newest last -> champion -> games in each recency bucket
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


# per recency bucket: how many games fall in it and their mean half-life weight
def bucket_weights(games: int) -> list[tuple[int, float]]:
    out = []
    for lo, hi in RECENCY:
        ages = range(lo, min(hi, games))
        mean = sum(0.5 ** (a / HALF_LIFE) for a in ages) / len(ages) if ages else 0.0
        out.append((len(ages), mean))
    return out


# A is the team that picks first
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
FLEX_SHARE = 0.1  # share of a champion's picks from which a role counts as one of its own
