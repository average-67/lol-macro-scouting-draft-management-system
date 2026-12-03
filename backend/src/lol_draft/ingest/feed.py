import json
import math
from bisect import bisect_right
from collections import defaultdict
from collections.abc import Iterator
from compression import zstd
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from lol_draft.ingest.align import align

type Json = dict[str, Any]
type Sample = tuple[int, float, float]  # clock seconds, x, y

POSITIONS_UNTIL_S = 600  # roles need the first 10 minutes only
GOLD_AT_S = 900
GOLD_STALE_S = 840  # a net-worth sample older than 14:00 does not stand for 15:00
JUNGLE_START_S = (75, 115)
JUNGLE_START_AT_S = 95
MAP_CENTRE = (7435.0, 7435.0)
CENTRE_RADIUS = 3000.0
SAMPLE_STEP_S = 5
DRAFT_EVENTS = {"team-picked-character": "pick", "team-banned-character": "ban"}
DRAGON_SUFFIX = "Drake"
ELDER = "player-completed-slayElderDragon"
FIRSTS = {
    "destroyTower": "first_tower",
    "slayRiftHerald": "first_herald",
    "slayVoidGrub": "first_grubs",
}


@dataclass(frozen=True, slots=True)
class DraftStep:
    seq: int
    kind: str
    team: str | None
    champion: str | None


@dataclass(slots=True)
class PlayerFeed:
    player: str
    team: str
    champion: str | None
    net_worth: float | None
    gold_15: float | None
    vision_score: float | None
    wards_cleared: int
    minions_early: float
    neutral_early: float
    centre_share: float | None
    jungle_pos_95: tuple[float, float] | None


@dataclass(slots=True)
class TeamFeed:
    team: str
    side: str
    dragons: int
    first_tower: bool
    first_herald: bool
    first_dragon: bool
    first_blood: bool
    first_grubs: bool


@dataclass(slots=True)
class GameFeed:
    game: str
    duration_s: int | None
    draft: list[DraftStep]
    players: list[PlayerFeed]
    teams: list[TeamFeed]
    positions: dict[str, list[Sample]]  # player -> samples up to 10:00, for the role rule


@dataclass
class _Game:
    """What the parser keeps for one game while it reads the feed."""

    state: Json = field(default_factory=dict)
    clock: int = 0
    draft_events: list[tuple[str, str | None, str | None]] = field(default_factory=list)
    positions: dict[str, dict[int, tuple[float, float]]] = field(
        default_factory=lambda: defaultdict(dict)
    )
    worth: dict[str, list[tuple[int, float]]] = field(default_factory=lambda: defaultdict(list))
    farm: dict[str, list[tuple[int, int, int]]] = field(default_factory=lambda: defaultdict(list))
    levels: dict[str, dict[int, int]] = field(default_factory=lambda: defaultdict(dict))
    dragons: list[tuple[str, int, str | None, str | None]] = field(default_factory=list)


def read_events(path: Path) -> Iterator[Json]:
    with zstd.open(path, "rt", encoding="utf-8") as lines:
        for line in lines:
            yield from json.loads(line).get("events", [])


def merge(base: Json, delta: Json) -> None:
    """Merge a partial state into the last full one; lists of dicts merge by `id`."""
    for key, value in delta.items():
        old = base.get(key)
        if isinstance(old, dict) and isinstance(value, dict):
            merge(old, value)
        elif isinstance(old, list) and isinstance(value, list) and _keyed(old, value):
            by_id = {item["id"]: item for item in old}
            for item in value:
                if item["id"] in by_id:
                    merge(by_id[item["id"]], item)
                else:
                    old.append(item)
        else:
            base[key] = value


def _keyed(*lists: list[Any]) -> bool:
    return all(isinstance(item, dict) and "id" in item for items in lists for item in items)


class FeedParser:
    def __init__(self) -> None:
        self.games: dict[str, _Game] = defaultdict(_Game)
        self.current: str | None = None

    def parse(self, path: Path) -> list[GameFeed]:
        for event in read_events(path):
            self.event(event)
        return [self.result(gid, game) for gid, game in self.games.items()]

    def event(self, raw: Json) -> None:
        full = bool(raw.get("includesFullState"))
        for state in (raw.get("seriesState") or {}).get("games") or []:
            self._absorb(state, full=full)
        if self.current is None:
            return
        game = self.games[self.current]
        etype: str = raw.get("type", "")
        reversed_ = (raw.get("action") or "").startswith("!")
        etype = etype.replace("-!", "-", 1)
        actor = raw.get("actor") or {}
        if etype in DRAFT_EVENTS:
            action = (
                DRAFT_EVENTS[etype],
                actor.get("id"),
                ((raw.get("target") or {}).get("state") or {}).get("name"),
            )
            if not reversed_:
                game.draft_events.append(action)
            elif action in game.draft_events:
                index = len(game.draft_events) - 1 - game.draft_events[::-1].index(action)
                del game.draft_events[index]
        elif etype == "player-completed-increaseLevel" and not reversed_:
            level = (
                int(((raw.get("target") or {}).get("state") or {}).get("completionCount", 0)) + 1
            )
            game.levels[actor.get("id", "")].setdefault(level, game.clock)
        elif etype == ELDER or (
            etype.startswith("player-completed-slay") and etype.endswith(DRAGON_SUFFIX)
        ):
            key = (etype, game.clock, actor.get("id"), (actor.get("state") or {}).get("teamId"))
            if not reversed_:
                game.dragons.append(key)
            else:
                game.dragons = [d for d in game.dragons if (d[0], d[2]) != (etype, key[2])]

    def _absorb(self, state: Json, *, full: bool) -> None:
        gid = state.get("id")
        if gid is None:
            return
        self.current = gid
        game = self.games[gid]
        clock = (state.get("clock") or {}).get("currentSeconds")
        if clock is not None:
            game.clock = int(clock)
        merge(game.state, state)
        for team in state.get("teams") or []:
            for player in team.get("players") or []:
                self._sample(game, player, full=full)

    @staticmethod
    def _sample(game: _Game, player: Json, *, full: bool) -> None:
        pid, t = player.get("id"), game.clock
        if pid is None:
            return
        position = player.get("position")
        if position and t <= POSITIONS_UNTIL_S:
            game.positions[pid][t] = (float(position["x"]), float(position["y"]))
        worth = player.get("netWorth")
        if worth is not None:
            game.worth[pid].append((t, float(worth)))
        if full and "unitKills" in player:
            units = {u.get("unitName"): int(u.get("count", 0)) for u in player["unitKills"]}
            game.farm[pid].append((t, units.get("minion", 0), units.get("neutralMinion", 0)))

    def result(self, gid: str, game: _Game) -> GameFeed:
        state = game.state
        teams_state = state.get("teams") or []
        positions = {
            pid: sorted((t, x, y) for t, (x, y) in samples.items())
            for pid, samples in game.positions.items()
        }
        players = [
            self._player(game, team.get("id", ""), p, positions.get(p.get("id", ""), []))
            for team in teams_state
            for p in team.get("players") or []
            if p.get("id")
        ]
        return GameFeed(
            game=gid,
            duration_s=(state.get("clock") or {}).get("currentSeconds"),
            draft=self._draft(state, game),
            players=players,
            teams=self._teams(teams_state, game),
            positions=positions,
        )

    @staticmethod
    def _draft(state: Json, game: _Game) -> list[DraftStep]:
        actions = sorted(
            (
                int(a.get("sequenceNumber", i + 1)),
                a.get("type"),
                (a.get("drafter") or {}).get("id"),
                (a.get("draftable") or {}).get("name"),
            )
            for i, a in enumerate(state.get("draftActions") or [])
        )
        steps = (
            [(kind, team, champion) for _, kind, team, champion in actions]
            if actions
            else list(game.draft_events)
        )
        return [DraftStep(i, k, t, c) for i, (k, t, c) in enumerate(align(steps), 1)]

    @staticmethod
    def _teams(teams_state: list[Json], game: _Game) -> list[TeamFeed]:
        dragons = sorted(game.dragons, key=lambda d: d[1])
        first_dragon = dragons[0][3] if dragons else None
        out = []
        for team in teams_state:
            tid = team.get("id", "")
            firsts = {
                FIRSTS[o["type"]]: bool(o.get("completedFirst"))
                for o in team.get("objectives") or []
                if o.get("type") in FIRSTS
            }
            out.append(
                TeamFeed(
                    team=tid,
                    side=team.get("side", ""),
                    dragons=sum(1 for d in dragons if d[3] == tid),
                    first_tower=firsts.get("first_tower", False),
                    first_herald=firsts.get("first_herald", False),
                    first_dragon=first_dragon == tid,
                    first_blood=bool(team.get("firstKill")),
                    first_grubs=firsts.get("first_grubs", False),
                )
            )
        return out

    @staticmethod
    def _player(game: _Game, tid: str, p: Json, samples: list[Sample]) -> PlayerFeed:
        pid = p["id"]
        units = {u.get("unitName"): int(u.get("count", 0)) for u in p.get("unitKills") or []}
        levels = game.levels.get(pid, {})
        start, end = levels.get(2), levels.get(7)
        farm = game.farm.get(pid, [])
        if start is not None and farm:
            stop = end if end is not None else farm[-1][0]
            minions = _interpolate(farm, stop, 1) - _interpolate(farm, start, 1)
            neutral = _interpolate(farm, stop, 2) - _interpolate(farm, start, 2)
        else:
            stop, minions, neutral = start, 0.0, 0.0
        return PlayerFeed(
            player=pid,
            team=tid,
            champion=(p.get("character") or {}).get("name"),
            net_worth=p.get("netWorth"),
            gold_15=_gold_15(game.worth.get(pid, [])),
            vision_score=p.get("visionScore"),
            wards_cleared=units.get("ward", 0),
            minions_early=minions,
            neutral_early=neutral,
            centre_share=_centre_share(samples, start, stop),
            jungle_pos_95=_jungle_start(samples),
        )


def _interpolate(farm: list[tuple[int, int, int]], t: int, column: int) -> float:
    """A running unitKills total at clock t, linear between full states, 0 at the start."""
    points = [(0, 0, 0), *farm]
    times = [p[0] for p in points]
    i = bisect_right(times, t)
    if i >= len(points):
        return float(points[-1][column])
    before, after = points[i - 1], points[i]
    span = after[0] - before[0]
    if span <= 0:
        return float(after[column])
    return before[column] + (after[column] - before[column]) * (t - before[0]) / span


def forward_fill(samples: list[Sample], start: int, stop: int) -> list[tuple[float, float]]:
    """Positions every 5 s from start to stop, each the last sample at or before that time."""
    times = [s[0] for s in samples]
    out = []
    for t in range(start, stop + 1, SAMPLE_STEP_S):
        i = bisect_right(times, t)
        if i:
            out.append((samples[i - 1][1], samples[i - 1][2]))
    return out


def _centre_share(samples: list[Sample], start: int | None, stop: int | None) -> float | None:
    if start is None or stop is None or not samples:
        return None
    points = forward_fill(samples, start, min(stop, POSITIONS_UNTIL_S))
    if not points:
        return None
    near = sum(1 for x, y in points if math.dist((x, y), MAP_CENTRE) <= CENTRE_RADIUS)
    return near / len(points)


def _jungle_start(samples: list[Sample]) -> tuple[float, float] | None:
    low, high = JUNGLE_START_S
    near = [s for s in samples if low <= s[0] <= high]
    if not near:
        return None
    best = min(near, key=lambda s: abs(s[0] - JUNGLE_START_AT_S))
    return best[1], best[2]


def _gold_15(worth: list[tuple[int, float]]) -> float | None:
    before = [w for w in worth if w[0] <= GOLD_AT_S]
    if not before:
        return None
    t, value = max(before, key=lambda w: w[0])
    return value if t >= GOLD_STALE_S else None


def parse_feed(path: Path) -> list[GameFeed]:
    return FeedParser().parse(path)
