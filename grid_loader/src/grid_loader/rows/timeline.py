import math
import re
from bisect import bisect_right
from collections import defaultdict
from functools import cached_property
from typing import TYPE_CHECKING, Any, NamedTuple

from grid_loader.read.feed import map_view
from grid_loader.read.items import CONTROL_WARD
from grid_loader.rows.tables import (
    BuffRow,
    ControlWardRow,
    ItemTradeRow,
    KillRow,
    LevelUpRow,
    MovementRow,
    ObjectiveRow,
    PlayerMinuteRow,
    UltimateRow,
)

if TYPE_CHECKING:
    from collections.abc import Iterable, Iterator, Sequence

    from grid_loader.read.feed.events import GameFeed, Kill, Sample, Taken
    from grid_loader.read.feed.map_view import Frame, Point
    from grid_loader.read.items import Catalog
    from grid_loader.read.models import Game
    from grid_loader.rows.numbers import Ids
    from grid_loader.rows.tables import Rows

LANE_TURRET = re.compile(r"-turret-(top|mid|bot)-(\d)$")
LANE_INHIBITOR = re.compile(r"-inhibitor-(top|mid|bot)$")
NEXUS_TIER = 4
INHIBITOR_GONE = 240
SAME_ULTIMATE = 20
LONGEST_BUFF = 200
LONGEST_SILENCE = 360
OTHER_SIDE = {"blue": "red", "red": "blue"}
MONSTERS = {"VoidGrub": "grubs", "RiftHerald": "herald", "Baron": "baron"}
UNCOUNTED_ULTIMATES = frozenset(
    {
        "Anivia",
        "Corki",
        "Elise",
        "Ivern",
        "Jayce",
        "Karma",
        "Kassadin",
        "Kog'Maw",
        "LeBlanc",
        "Nidalee",
        "Quinn",
        "Sylas",
        "Udyr",
        "Zoe",
    }
)


class Objective(NamedTuple):
    t: int
    kind: str
    team: str
    player: str | None
    dragon_type: str | None = None
    lane: str | None = None
    tier: int | None = None
    back_at: int | None = None


class Timeline:
    def __init__(self, game: Game, feed: GameFeed, ids: Ids) -> None:
        self.feed = feed
        self.id = ids.games[game.grid_id]
        self.players = {p.grid_id: ids.players[p.grid_id] for p in game.players}
        self.teams = {t.grid_id: ids.teams[t.grid_id] for t in game.teams}
        self.team_of = {p.grid_id: ids.teams[p.team] for p in game.players}
        self.champions = {p.grid_id: p.champion for p in game.players}
        self.sides = {t.side: t.grid_id for t in game.teams}
        self.end = game.seconds or 0

    def rows(self, items: Catalog) -> Rows:
        return {
            PlayerMinuteRow: list(self._minutes()),
            KillRow: self._kills(),
            ObjectiveRow: self._objectives(),
            ItemTradeRow: self._items(items),
            LevelUpRow: self._numbered(LevelUpRow, self._level_ups()),
            UltimateRow: self._numbered(UltimateRow, self._ultimates()),
            ControlWardRow: self._numbered(ControlWardRow, self._control_wards()),
            BuffRow: self._numbered(BuffRow, self._buffs()),
            MovementRow: list(self._movement()),
        }

    @cached_property
    def kills(self) -> dict[tuple[int, str], list[Kill]]:
        found: dict[tuple[int, str], list[Kill]] = defaultdict(list)
        for kill in self.feed.kills:
            found[kill.t, kill.victim].append(kill)
        return found

    @cached_property
    def objectives(self) -> list[Objective]:
        return [*self._monsters(), *self._turrets(), *self._plates(), *self._inhibitors()]

    @cached_property
    def frames(self) -> dict[str, Frame]:
        bases = {}
        for team in self.feed.teams:
            starts = [
                self.feed.starts[p["id"]]
                for p in team.get("players") or []
                if p["id"] in self.feed.starts
            ]
            bases[team["side"]] = map_view.fountain(team["side"], starts)
        return {
            team: map_view.frame(bases[side], bases[OTHER_SIDE[side]])
            for side, team in self.sides.items()
        }

    def _numbered(self, row: type[Any], found: Iterable[tuple]) -> list[Any]:
        ordered = sorted(found, key=lambda x: tuple(map(_empty_last, x)))
        return [row(self.id, number, *x) for number, x in enumerate(ordered, 1)]

    def _on_picture(self, team: str, at: Point | None) -> tuple[float | None, float | None]:
        return (None, None) if at is None else map_view.on_picture(self.frames[team].view(at))

    def _minutes(self) -> Iterator[PlayerMinuteRow]:
        for player, number in self.players.items():
            gold, xp = self.feed.gold.get(player, []), self.feed.xp.get(player, [])
            creeps = [(f.t, f.minions + f.monsters) for f in self.feed.farm.get(player, [])]
            for minute in range(1, self.end // 60 + 1):
                yield PlayerMinuteRow(
                    self.id,
                    number,
                    minute,
                    _nearest(_newest_at(gold, minute * 60)),
                    _nearest(_line_at(xp, minute * 60)),
                    _line_at(creeps, minute * 60),
                )

    def _kills(self) -> list[KillRow]:
        first_blood = {t["id"] for t in self.feed.teams if t.get("firstKill")}
        found = []
        for (t, victim), same in self.kills.items():
            kill = min(same, key=lambda k: self.players[k.killer])
            order = t, kill.team not in first_blood, self.players[victim]
            row = (
                t,
                self.players[kill.killer],
                self.players[victim],
                self.teams[kill.team],
                self.teams[kill.victim_team],
                sorted(self.players[h] for h in kill.helpers if h in self.players),
                *self._on_picture(kill.team, kill.killer_at),
                *self._on_picture(kill.team, kill.victim_at),
                self.feed.respawns.get((t, victim)),
            )
            found.append((order, row))
        for t, victim in self.feed.executed:
            if victim in self.players:
                order = t, True, self.players[victim]
                nobody = (None, self.players[victim], None, self.team_of[victim], [])
                found.append((order, (t, *nobody, None, None, None, None, None)))
        found.sort(key=lambda x: x[0])
        return [KillRow(self.id, number, *row) for number, (_, row) in enumerate(found, 1)]

    def _objectives(self) -> list[ObjectiveRow]:
        first = {
            team["id"]
            for team in self.feed.teams
            for done in team.get("objectives") or []
            if done.get("type") == "destroyTower" and done.get("completedFirst")
        }
        found = []
        for o in [*self.objectives, *self._nexus_towers()]:
            player = self.players.get(o.player or "")
            is_first = o.kind == "tower" and o.tier != NEXUS_TIER and o.team in first
            places = (self.teams[o.team], o.lane, o.tier, player)
            order = (o.t, o.kind, not is_first, *map(_empty_last, places))
            row = self.teams[o.team], player, o.kind, o.dragon_type, o.lane, o.tier, o.back_at
            found.append((order, (o.t, *row)))
        found.sort(key=lambda x: x[0])
        return [ObjectiveRow(self.id, number, *row) for number, (_, row) in enumerate(found, 1)]

    def _monsters(self) -> Iterator[Objective]:
        for t, name, team, player in self.feed.monsters:
            if name.startswith("RiftScuttler"):
                lane = name.removeprefix("RiftScuttler").lower()
                yield Objective(t, "scuttle", team, player, lane=lane)
            elif name.endswith("Drake") or name == "ElderDragon":
                dragon = name.removesuffix("Drake").removesuffix("Dragon").lower()
                yield Objective(t, "dragon", team, player, dragon_type=dragon)
            elif kind := "atakhan" if name.endswith("Atakhan") else MONSTERS.get(name):
                yield Objective(t, kind, team, player)

    def _turrets(self) -> Iterator[Objective]:
        by = {taken.name: taken.player for taken in self.feed.turrets if taken.player}
        seen: set[str] = set()
        for taken in sorted(self.feed.turrets, key=lambda x: (x.t, x.team, x.name)):
            if taken.name not in seen and (place := LANE_TURRET.search(taken.name)):
                player = by.get(taken.name)
                lane, tier = place[1], int(place[2])
                yield Objective(taken.t, "tower", taken.team, player, lane=lane, tier=tier)
            seen.add(taken.name)

    def _plates(self) -> Iterator[Objective]:
        for t, name, team, player in self.feed.plates:
            tier = name.lstrip("topmidb")
            lane = name.rstrip("123")
            yield Objective(t, "plate", team, player, lane=lane, tier=int(tier) if tier else None)

    def _inhibitors(self) -> Iterator[Objective]:
        fallen: dict[tuple[int, str], Taken] = {}
        for taken in self.feed.inhibitors:
            same = fallen.get((taken.t, taken.name), taken)
            fallen[taken.t, taken.name] = taken._replace(player=taken.player or same.player)
        for taken in fallen.values():
            if place := LANE_INHIBITOR.search(taken.name):
                back = (
                    t
                    for t, name in self.feed.inhibitors_back
                    if name == taken.name and t - taken.t >= INHIBITOR_GONE
                )
                yield Objective(
                    taken.t,
                    "inhibitor",
                    taken.team,
                    taken.player,
                    lane=place[1],
                    back_at=min(back, default=None),
                )

    def _nexus_towers(self) -> Iterator[Objective]:
        for t, turret, player in self.feed.nexus:
            team = self.sides[OTHER_SIDE[turret.split("-", 1)[0]]]
            yield Objective(t, "tower", team, player, tier=NEXUS_TIER)

    def _items(self, items: Catalog) -> list[ItemTradeRow]:
        kept = {
            (player, items[name].id)
            for player, names in self.feed.inventory.items()
            for name in names
            if name in items
        }
        last_bought: dict[tuple[str, int], int] = {}
        found = []
        for action, moves in (("bought", self.feed.bought), ("sold", self.feed.sold)):
            for move in sorted(moves):
                item = items.get(self.feed.item_names.get(move.item, ""))
                if item is None or move.player not in self.players:
                    continue
                if action == "bought":
                    last_bought[move.player, item.id] = len(found)
                who = self.players[move.player], self.team_of[move.player]
                is_kept = False if action == "bought" else None
                found.append((move.t, *who, action, item.id, is_kept))
        for key in kept & last_bought.keys():
            found[last_bought[key]] = (*found[last_bought[key]][:-1], True)
        return self._numbered(ItemTradeRow, found)

    def _level_ups(self) -> Iterator[tuple]:
        for player, levels in self.feed.levels.items():
            if player in self.players:
                for level, t in levels.items():
                    yield t, self.players[player], self.team_of[player], level

    def _ultimates(self) -> Iterator[tuple]:
        last: dict[str, int] = {}
        for t, _, player in sorted(self.feed.ultimates):
            if self.champions.get(player) in UNCOUNTED_ULTIMATES or player not in self.players:
                continue
            if t - last.get(player, -SAME_ULTIMATE - 1) > SAME_ULTIMATE:
                yield t, self.players[player], self.team_of[player]
            last[player] = t

    def _control_wards(self) -> Iterator[tuple]:
        wards = {item for item, name in self.feed.item_names.items() if name == CONTROL_WARD}
        for action, moves in (("bought", self.feed.bought), ("placed", self.feed.lost)):
            for t, item, team, player, at in moves:
                if item in wards and player in self.players:
                    place = self._on_picture(team, at)
                    yield t, self.players[player], self.team_of[player], action, *place

    def _buffs(self) -> Iterator[tuple]:
        ends: dict[tuple[int, str], int | None] = {}
        for buff in self.feed.buffs:
            until = buff.until
            if until is not None and until - buff.t > LONGEST_BUFF:
                until = None
            before = ends.get((buff.t, buff.player))
            ends[buff.t, buff.player] = max(
                (x for x in (before, until) if x is not None), default=None
            )
        for (t, player), until in ends.items():
            if player in self.players:
                yield t, self.players[player], self.team_of[player], "baron", until

    def _movement(self) -> Iterator[MovementRow]:
        for team in self.feed.teams:
            view = self.frames[team["id"]].view
            for player in (p["id"] for p in team.get("players") or [] if p["id"] in self.players):
                track = self.feed.tracks[player]
                if len(track.times) <= 1:
                    continue
                for minute in range(self.end // 60 + 1):
                    if places := track.minute(minute, self.end):
                        shown = [at and _picture_place(view(at)) for at in places]
                        yield MovementRow(
                            self.id,
                            self.players[player],
                            minute,
                            self.team_of[player],
                            [at and at[0] for at in shown],
                            [at and at[1] for at in shown],
                        )


def _empty_last(value: object) -> tuple[bool, object]:
    return value is None, value if value is not None else 0


def _picture_place(view: Point) -> Point:
    x, y = map_view.on_picture((round(view[0], 5), round(view[1], 5)))
    return _four_digits(x), _four_digits(y)


def _four_digits(value: float) -> float:
    return math.copysign(math.floor(abs(value) * 10_000 + 0.5), value) / 10_000


def _nearest(value: float | None) -> int | None:
    return None if value is None else math.floor(value + 0.5)


def _newest_at(samples: list[Sample], t: int) -> float | None:
    found = next((s for s in reversed(samples) if s.t <= t), None)
    return found.value if found and found.t >= t - 60 else None


def _line_at(samples: Sequence[tuple[int, float]], t: int) -> float | None:
    points = [(0, 0.0), *samples]
    i = bisect_right(points, t, key=lambda p: p[0])
    if i >= len(points):
        return None
    before, after = points[i - 1], points[i]
    if before[0] == t:
        return before[1]
    if after[0] - before[0] > LONGEST_SILENCE:
        return None
    return before[1] + (after[1] - before[1]) * (t - before[0]) / (after[0] - before[0])
