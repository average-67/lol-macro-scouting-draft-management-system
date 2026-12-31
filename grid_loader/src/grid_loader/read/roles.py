import itertools
import math
from bisect import bisect_right
from collections import Counter, defaultdict
from itertools import groupby
from typing import TYPE_CHECKING, NamedTuple

if TYPE_CHECKING:
    from collections.abc import Sequence
    from datetime import datetime

    from grid_loader.read.feed.events import Farm, GameFeed
    from grid_loader.read.feed.map_view import Point
    from grid_loader.read.models import Player

type Counts = dict[str, Counter[str]]

ROLES = ("top", "jungle", "mid", "bot", "support")
EARLY_UNTIL = 600
MAP_CENTRE, CENTRE_RADIUS = (7435.0, 7435.0), 3000.0
DUO_DISTANCE = 1487.0
PLAYER_WEIGHT = 2


class Seat(NamedTuple):
    player: str
    minions: float
    monsters: float
    centre_share: float

    @property
    def farm(self) -> float:
        return self.minions + self.monsters


def roles_of(team: list[str], feed: GameFeed) -> dict[str, str]:
    if len(team) != len(ROLES):
        return {}
    left = [_seat(player, feed) for player in team]
    jungler = max(left, key=lambda s: s.monsters)
    left.remove(jungler)
    support = min(left, key=lambda s: s.farm)
    left.remove(support)
    mid = max(left, key=lambda s: s.farm * s.centre_share)
    left.remove(mid)
    beside = feed.tracks[support.player].last_known(0, EARLY_UNTIL)
    bot = max(
        left, key=lambda s: _share_near(feed.tracks[s.player].last_known(0, EARLY_UNTIL), beside)
    )
    left.remove(bot)
    return {
        left[0].player: "top",
        jungler.player: "jungle",
        mid.player: "mid",
        bot.player: "bot",
        support.player: "support",
    }


class Played(NamedTuple):
    player: str
    event: str
    started_at: datetime
    role: str | None


def role_until_then(games: Sequence[Played]) -> list[str | None]:
    found: list[str | None] = [None] * len(games)
    by_event: dict[tuple[str, str], list[int]] = defaultdict(list)
    for place, played in enumerate(games):
        by_event[played.player, played.event].append(place)
    for order in by_event.values():
        votes: Counter[str] = Counter()
        newest: dict[str, datetime] = {}
        order.sort(key=lambda at: games[at].started_at)
        for started_at, same_time in groupby(order, key=lambda at: games[at].started_at):
            batch = [(i, games[i].role) for i in same_time]
            for i, role in batch:
                now, last = votes.copy(), newest.copy()
                if role is not None:
                    now[role] += 1
                    last[role] = started_at
                found[i] = _most_often(now, last)
            for _, role in batch:
                if role is not None:
                    votes[role] += 1
                    newest[role] = started_at
    return found


class RoleHistory:
    def __init__(self, champions: Counts | None = None, players: Counts | None = None) -> None:
        self.champions: Counts = defaultdict(Counter, champions or {})
        self.players: Counts = defaultdict(Counter, players or {})

    def add(self, player: Player) -> None:
        if player.role is not None:
            self.champions[player.champion][player.role] += 1
            self.players[player.grid_id][player.role] += 1

    def seat(self, team: list[Player]) -> None:
        if len(team) != len(ROLES):
            return
        fit = [
            [
                _likely(self.champions[p.champion], role)
                + PLAYER_WEIGHT * _likely(self.players[p.grid_id], role)
                for role in ROLES
            ]
            for p in team
        ]
        seats = max(
            itertools.permutations(range(len(ROLES))),
            key=lambda order: sum(row[place] for row, place in zip(fit, order, strict=True)),
        )
        for player, seat in zip(team, seats, strict=True):
            player.role = ROLES[seat]


def _most_often(votes: Counter[str], newest: dict[str, datetime]) -> str | None:
    return max(reversed(votes), key=lambda role: (votes[role], newest[role]), default=None)


def _seat(player: str, feed: GameFeed) -> Seat:
    farm = feed.farm.get(player, [])
    start, end = (feed.levels[player].get(level) for level in (2, 7))
    if start is None or not farm:
        return Seat(player, 0.0, 0.0, 0.0)
    stop = farm[-1].t if end is None else end
    places = feed.tracks[player].last_known(start, min(stop, EARLY_UNTIL))
    near = sum(math.dist(at, MAP_CENTRE) <= CENTRE_RADIUS for at in places)
    before, after = _farm_at(farm, start), _farm_at(farm, stop)
    return Seat(
        player,
        after[0] - before[0],
        after[1] - before[1],
        near / len(places) if places else 0.0,
    )


def _farm_at(farm: list[Farm], t: int) -> tuple[float, float]:
    points = [(0, 0, 0), *farm]
    i = bisect_right(points, t, key=lambda p: p[0])
    if i >= len(points):
        return float(points[-1][1]), float(points[-1][2])
    before, after = points[i - 1], points[i]
    gone, span = t - before[0], after[0] - before[0]
    return (
        before[1] + (after[1] - before[1]) * gone / span,
        before[2] + (after[2] - before[2]) * gone / span,
    )


def _share_near(places: list[Point], others: list[Point]) -> float:
    pairs = list(zip(places, others, strict=False))
    return sum(math.dist(a, b) <= DUO_DISTANCE for a, b in pairs) / len(pairs) if pairs else 0.0


def _likely(counts: Counter[str], role: str) -> float:
    return math.log((counts[role] + 0.5) / (counts.total() + 0.5 * len(ROLES)))
