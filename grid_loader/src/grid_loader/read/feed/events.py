import json
from collections import defaultdict
from compression import zstd
from typing import TYPE_CHECKING, Any, NamedTuple

from grid_loader.read.feed.movement import Track
from grid_loader.read.models import DraftStep

if TYPE_CHECKING:
    from collections.abc import Callable, Iterator
    from pathlib import Path

    from grid_loader.read.feed.map_view import Point
    from grid_loader.read.models import Json

START_UNTIL = 20
XP_UNTIL = 32 * 60 + 30
SLAY = "player-completed-slay"
PLATE = "-completed-destroyTurretPlate"
LEVEL_UP = "player-completed-increaseLevel"
ULTIMATE = "-r"
NEXUS_TOWER = "-turret-base-"
DRAFT = {"team-picked-character": "pick", "team-banned-character": "ban"}
NOT_MERGED = frozenset({"inventory", "abilities"})


class Sample(NamedTuple):
    t: int
    value: float


class Farm(NamedTuple):
    t: int
    minions: int
    monsters: int


class Kill(NamedTuple):
    t: int
    team: str
    killer: str
    victim_team: str
    victim: str
    killer_at: Point | None
    victim_at: Point | None
    helpers: list[str]


class Taken(NamedTuple):
    t: int
    name: str
    team: str
    player: str | None


class Moved(NamedTuple):
    t: int
    item: str
    team: str
    player: str
    at: Point | None = None


class Press(NamedTuple):
    t: int
    team: str
    player: str


class NexusTower(NamedTuple):
    t: int
    turret: str
    player: str | None


class Buff:
    def __init__(self, t: int, player: str, effect: str) -> None:
        self.t, self.player, self.effect = t, player, effect
        self.until: int | None = None


class GameFeed:
    def __init__(self) -> None:
        self.state: Json = {}
        self.clock = 0
        self.tracks: dict[str, Track] = defaultdict(Track)
        self.starts: dict[str, Point] = {}
        self.gold: dict[str, list[Sample]] = defaultdict(list)
        self.xp: dict[str, list[Sample]] = defaultdict(list)
        self.farm: dict[str, list[Farm]] = defaultdict(list)
        self.levels: dict[str, dict[int, int]] = defaultdict(dict)
        self.item_names: dict[str, str] = {}
        self.held: dict[str, set[str]] = defaultdict(set)
        self.inventory: dict[str, set[str]] = {}
        self.draft: list[DraftStep] = []
        self.kills: list[Kill] = []
        self.respawns: dict[tuple[int, str], int] = {}
        self.executed: list[tuple[int, str]] = []
        self.monsters: list[Taken] = []
        self.turrets: list[Taken] = []
        self.plates: list[Taken] = []
        self.nexus: list[NexusTower] = []
        self.inhibitors: list[Taken] = []
        self.inhibitors_back: list[tuple[int, str]] = []
        self.bought: list[Moved] = []
        self.sold: list[Moved] = []
        self.lost: list[Moved] = []
        self.ultimates: list[Press] = []
        self.buffs: list[Buff] = []
        self.handlers: dict[str, Callable[[Json, str], None]] = {
            "player-killed-player": self._kill,
            "team-killed-player": self._execution,
            "team-destroyed-tower": self._turret,
            "player-destroyed-tower": self._turret,
            "team-destroyed-fortifier": self._inhibitor,
            "player-destroyed-fortifier": self._inhibitor,
            "game-respawned-fortifier": self._inhibitor_back,
            "player-used-ability": self._ability,
            "player-acquired-statusEffect": self._buff,
            "player-lost-statusEffect": self._buff_end,
            LEVEL_UP: self._level_up,
        }

    @property
    def teams(self) -> list[Json]:
        return self.state.get("teams") or []

    def absorb(self, state: Json, *, is_full: bool) -> None:
        clock = (state.get("clock") or {}).get("currentSeconds")
        if clock is not None:
            self.clock = int(clock)
        merge(self.state, state)
        players = {p["id"]: p for team in self.teams for p in team.get("players") or []}
        for team in state.get("teams") or []:
            for player in team.get("players") or []:
                self._sample(player, players[player["id"]], is_full=is_full)

    def apply(self, event: Json) -> None:
        kind = event.get("type", "").replace("-!", "-", 1)
        if handler := self.handlers.get(kind):
            handler(event, kind)
        elif kind in DRAFT:
            self._draft(event, kind)
        elif kind.endswith("-item"):
            self._item(event, kind)
        elif kind.startswith(SLAY):
            _record(self.monsters, self._taken(event, kind.removeprefix(SLAY)), event)
        elif PLATE in kind:
            lane = kind.split(PLATE, 1)[1].lower()
            _record(self.plates, self._taken(event, lane), event)

    def _sample(self, sent: Json, known: Json, *, is_full: bool) -> None:
        pid, t = sent["id"], self.clock
        if "alive" in sent:
            self.tracks[pid].alive(t, is_alive=bool(sent["alive"]))
        if at := _place(sent.get("position")):
            self.tracks[pid].place(t, at)
            if t <= START_UNTIL:
                self.starts.setdefault(pid, at)
        if (gold := known.get("netWorth")) is not None:
            self.gold[pid].append(Sample(t, gold))
        if (xp := known.get("experiencePoints")) is not None and t <= XP_UNTIL:
            self.xp[pid].append(Sample(t, xp))
        if is_full:
            self._full_state(pid, sent, known)

    def _full_state(self, pid: str, sent: Json, known: Json) -> None:
        if "unitKills" in known:
            units = {u.get("unitName"): int(u.get("count", 0)) for u in known["unitKills"]}
            farm = Farm(self.clock, units.get("minion", 0), units.get("neutralMinion", 0))
            self.farm[pid].append(farm)
        items = (sent.get("inventory") or {}).get("items") or []
        named = {i["id"]: i["name"] for i in items if i.get("name")}
        self.item_names |= named
        self.inventory[pid] = set(named.values())
        self.held[pid] |= self.inventory[pid]

    def _taken(self, event: Json, name: str) -> Taken:
        actor = event.get("actor") or {}
        is_player = actor.get("type") == "player"
        team = _team_of(actor) if is_player else str(actor.get("id", ""))
        return Taken(self.clock, name, team, str(actor.get("id", "")) if is_player else None)

    def _kill(self, event: Json, _: str) -> None:
        actor, target = event.get("actor") or {}, event.get("target") or {}
        victim = target.get("state") or {}
        change = (actor.get("stateDelta") or {}).get("game") or {}
        helpers = change.get("killAssistsReceivedFromPlayer") or []
        kill = Kill(
            self.clock,
            _team_of(actor),
            str(actor.get("id", "")),
            _team_of(target),
            str(target.get("id", "")),
            _place(((actor.get("state") or {}).get("game") or {}).get("position")),
            _place((victim.get("game") or {}).get("position")),
            [str(h.get("playerId", "")) for h in helpers],
        )
        _record(self.kills, kill, event)
        respawn = (victim.get("game") or {}).get("respawnClock") or {}
        if (seconds := respawn.get("currentSeconds")) is not None:
            self.respawns.setdefault((kill.t, kill.victim), seconds)

    def _execution(self, event: Json, _: str) -> None:
        _record(self.executed, (self.clock, event["target"]["id"]), event)

    def _turret(self, event: Json, _: str) -> None:
        turret = str((event.get("target") or {}).get("id", ""))
        taken = self._taken(event, turret)
        _record(self.turrets, taken, event)
        if NEXUS_TOWER in turret:
            _record(self.nexus, NexusTower(self.clock, turret, taken.player), event)

    def _inhibitor(self, event: Json, _: str) -> None:
        inhibitor = str((event.get("target") or {}).get("id", ""))
        _record(self.inhibitors, self._taken(event, inhibitor), event)

    def _inhibitor_back(self, event: Json, _: str) -> None:
        inhibitor = str((event.get("target") or {}).get("id", ""))
        _record(self.inhibitors_back, (self.clock, inhibitor), event)

    def _ability(self, event: Json, _: str) -> None:
        name = ((event.get("target") or {}).get("state") or {}).get("name") or ""
        if name.endswith(ULTIMATE):
            actor = event.get("actor") or {}
            press = Press(self.clock, _team_of(actor), str(actor.get("id", "")))
            _record(self.ultimates, press, event)

    def _buff(self, event: Json, _: str) -> None:
        if _is_taken_back(event):
            return
        self.buffs.append(Buff(self.clock, event["actor"]["id"], event["target"]["id"]))

    def _buff_end(self, event: Json, _: str) -> None:
        player, effect = event["actor"]["id"], event["target"]["id"]
        for buff in reversed(self.buffs):
            if (buff.player, buff.effect, buff.until) == (player, effect, None):
                buff.until = self.clock
                return

    def _level_up(self, event: Json, _: str) -> None:
        if _is_taken_back(event):
            return
        done = ((event.get("target") or {}).get("state") or {}).get("completionCount", 0)
        player = (event.get("actor") or {}).get("id", "")
        self.levels[player].setdefault(int(done) + 1, self.clock)

    def _draft(self, event: Json, kind: str) -> None:
        champion = ((event.get("target") or {}).get("state") or {}).get("name")
        step = DraftStep(DRAFT[kind], (event.get("actor") or {}).get("id"), champion)
        if not _is_taken_back(event):
            self.draft.append(step)
        elif step in self.draft:
            del self.draft[len(self.draft) - 1 - self.draft[::-1].index(step)]

    def _item(self, event: Json, kind: str) -> None:
        actor, target = event.get("actor") or {}, event.get("target") or {}
        item, name = target.get("id"), (target.get("state") or {}).get("name")
        if not item:
            return
        if name and not _is_taken_back(event):
            self.item_names[item] = name
        elif name and self.item_names.get(item) == name:
            del self.item_names[item]
        moves = {
            "player-purchased-item": self.bought,
            "player-sold-item": self.sold,
            "player-lost-item": self.lost,
        }
        if (rows := moves.get(kind)) is None:
            return
        at = ((actor.get("state") or {}).get("game") or {}).get("position")
        place = _place(at) if rows is self.lost else None
        moved = Moved(self.clock, item, _team_of(actor), str(actor.get("id", "")), place)
        _record(rows, moved, event)


class Feed(NamedTuple):
    games: dict[str, GameFeed]
    last_state: Json


def read(path: Path) -> Feed:
    games: dict[str, GameFeed] = {}
    current: GameFeed | None = None
    rolled_back: set[str] = set()
    last_line = '{"events": []}'
    for line, event in _events(path):
        if event["type"] == "series-!started-game":
            rolled_back.add(event["target"]["id"])
        series = event.get("seriesState") or {}
        last_line = line if series else last_line
        for state in series.get("games") or []:
            current = games.setdefault(state["id"], GameFeed())
            current.absorb(state, is_full=bool(event.get("includesFullState")))
        if current is not None:
            current.apply(event)
    states = (e["seriesState"] for e in json.loads(last_line)["events"] if e.get("seriesState"))
    return Feed({k: g for k, g in games.items() if k not in rolled_back}, next(states, {}))


def merge(known: Json, sent: Json) -> None:
    for key, value in sent.items():
        if key in NOT_MERGED:
            continue
        old = known.get(key)
        if type(value) is dict and type(old) is dict:
            merge(old, value)
        elif type(value) is list and type(old) is list and _have_ids(old) and _have_ids(value):
            by_id = {item["id"]: item for item in old}
            for item in value:
                if item["id"] in by_id:
                    merge(by_id[item["id"]], item)
                else:
                    old.append(item)
        else:
            known[key] = value


def _events(path: Path) -> Iterator[tuple[str, Json]]:
    with zstd.open(path, "rt", encoding="utf-8") as lines:
        for line in lines:
            for event in json.loads(line).get("events", []):
                yield line, event


def _have_ids(items: list[Any]) -> bool:
    return all(type(item) is dict and "id" in item for item in items)


def _team_of(actor: Json) -> str:
    return str((actor.get("state") or {}).get("teamId", ""))


def _place(position: Json | None) -> Point | None:
    return (float(position["x"]), float(position["y"])) if position else None


def _is_taken_back(event: Json) -> bool:
    action = event.get("action")
    return "-!" in event["type"] if action is None else action.startswith("!")


def _record(rows: list[Any], row: tuple, event: Json) -> None:
    if not _is_taken_back(event):
        rows.append(row)
        return
    for i in range(len(rows) - 1, -1, -1):
        if rows[i][1:] == row[1:]:
            del rows[i]
            return
