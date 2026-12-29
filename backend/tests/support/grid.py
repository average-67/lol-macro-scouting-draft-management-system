import csv
import itertools
import json
from compression import zstd
from dataclasses import dataclass, field, replace
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any, Literal

from lol_draft.core.draft import ORDER, ROLES
from lol_draft.core.settings import Settings
from lol_draft.dao.app_schema import unpack
from lol_draft.dao.counters import CounterDao
from lol_draft.dao.engine import connect
from lol_draft.export import build as export
from lol_draft.ingest.build import ingest

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Engine

type Json = dict[str, Any]

# where each role stands early on (Summoner's Rift units, blue base bottom-left)
START_S = 20  # the players stand at their fountain until then
SWAP_UNTIL_S = 150
ROLE_SPOT = {
    "top": (1500.0, 12500.0),
    "jungle": (4000.0, 7500.0),
    "mid": (7300.0, 7500.0),
    "bot": (12500.0, 1500.0),
    "support": (12300.0, 1700.0),
}
# unitKills by role at each full state: (minions per minute, neutral monsters per minute)
ROLE_FARM = {
    "top": (7.0, 0.2),
    "jungle": (0.5, 5.0),
    "mid": (8.0, 0.3),
    "bot": (8.5, 0.2),
    "support": (1.0, 0.0),
}
_ids = itertools.count(1)
CONTROL_WARD_ID = "item-control-ward"
PURCHASES = {"Plated Steelcaps": 540, "Trinity Force": 700, "Sundered Sky": 1100}


def new_id() -> str:
    return f"{next(_ids):08d}-0000-0000-0000-000000000000"


@dataclass
class FakePlayer:
    name: str
    pid: str = field(default_factory=lambda: str(next(_ids) + 900_000))


@dataclass
class FakeTeam:
    name: str
    players: list[FakePlayer]  # in role order: top, jungle, mid, bot, support
    tid: str = field(default_factory=lambda: str(next(_ids) + 50_000))

    @classmethod
    def of(cls, name: str, *players: str) -> FakeTeam:
        names = players or tuple(f"{name[:3]}{role}" for role in ROLES)
        return cls(name, [FakePlayer(p) for p in names])


@dataclass
class FakeGame:
    blue: FakeTeam
    red: FakeTeam
    winner: Literal["blue", "red"]
    picks: dict[str, list[str]]  # side -> 5 champions in role order
    bans: dict[str, list[str | None]]  # side -> 5 bans in draft order (None = missed)
    patch: str = "16.1"
    first_pick: Literal["blue", "red"] = "blue"
    valid: bool = True
    minutes: float = 30.0
    gold_15: dict[str, float] = field(default_factory=dict)  # player name -> net worth at 15
    jungle_top: dict[str, bool] = field(default_factory=dict)  # side -> jungler starts top half
    dragons: dict[str, int] = field(default_factory=dict)
    first_tower: Literal["blue", "red"] = "blue"
    wards: dict[str, int] = field(default_factory=dict)  # side -> wards cleared
    # side -> how many control wards its support places in its own and in the enemy half
    control_wards: dict[str, tuple[int, int]] = field(default_factory=dict)
    kills: list[tuple[str, int]] = field(default_factory=list)  # (side of the killer, clock s)
    # (side, monster as in the event type after "slay", e.g. "VoidGrub", clock s)
    monsters: list[tuple[str, str, int]] = field(default_factory=list)
    invade: tuple[str, ...] = ()  # sides whose jungler stands deep in the enemy half until 1:20
    towers: list[tuple[str, str, int]] = field(default_factory=list)  # (taker side, tower, clock)
    plates: list[tuple[str, str, int]] = field(default_factory=list)  # (taker side, lane, clock)
    player_plates: list[tuple[str, str, int]] = field(default_factory=list)  # with a player named
    swap: tuple[str, ...] = ()  # sides whose bot duo goes top and top laner bot until 2:30
    gid: str = field(default_factory=new_id)

    def team(self, side: str) -> FakeTeam:
        return self.blue if side == "blue" else self.red

    # (kind, side, champion) on the 20-step order
    def draft(self) -> list[tuple[str, str, str | None]]:
        slots = {"A": self.first_pick, "B": "red" if self.first_pick == "blue" else "blue"}
        picks = {side: iter(champions) for side, champions in self.picks.items()}
        bans = {side: iter(champions) for side, champions in self.bans.items()}
        out = []
        for step in ORDER:
            side = slots[step.slot]
            source = picks if step.kind == "pick" else bans
            out.append((step.kind, side, next(source[side])))
        return out


@dataclass
class FakeSeries:
    event: str
    stage: str
    start: datetime
    games: list[FakeGame]
    sid: str = field(default_factory=lambda: str(next(_ids) + 2_700_000))


def game(
    blue: FakeTeam,
    red: FakeTeam,
    blue_picks: list[str],
    red_picks: list[str],
    *,
    winner: Literal["blue", "red"] = "blue",
    blue_bans: list[str | None] | None = None,
    red_bans: list[str | None] | None = None,
    **extra: Any,
) -> FakeGame:
    return FakeGame(
        blue=blue,
        red=red,
        winner=winner,
        picks={"blue": blue_picks, "red": red_picks},
        bans={
            "blue": blue_bans or [f"BanB{i}" for i in range(5)],
            "red": red_bans or [f"BanR{i}" for i in range(5)],
        },
        **extra,
    )


class FakeGrid:
    def __init__(self, root: Path) -> None:
        self.root = root
        self.series: list[FakeSeries] = []
        self.extra_rows: list[dict[str, str]] = []

    def add(self, event: str, start: datetime, *games: FakeGame, stage: str = "Regular") -> None:
        self.series.append(FakeSeries(event, stage, start, list(games)))

    def write(self) -> Path:
        (self.root / "meta").mkdir(parents=True, exist_ok=True)
        (self.root / "lol").mkdir(parents=True, exist_ok=True)
        self._write_meta()
        for series in self.series:
            self._write_feed(series)
        return self.root

    def teams(self) -> dict[str, FakeTeam]:
        return {t.tid: t for s in self.series for g in s.games for t in (g.blue, g.red)}

    def _starts(self, series: FakeSeries) -> list[datetime]:
        return [series.start + timedelta(hours=i) for i in range(len(series.games))]

    def _write_meta(self) -> None:
        games, rosters, series_rows = [], [], []
        for series in self.series:
            series_rows.append(
                {
                    "series_id": series.sid,
                    "event": series.event,
                    "stage": series.stage,
                    "scheduled_start": _iso(series.start),
                    "teams": f"{series.games[0].blue.name} vs {series.games[0].red.name}",
                    "file": f"lol/events_{series.sid}_grid.jsonl.zst",
                }
            )
            for number, (g, start) in enumerate(
                zip(series.games, self._starts(series), strict=True), 1
            ):
                games.append(
                    {
                        "title": "lol",
                        "series_id": series.sid,
                        "game_id": g.gid,
                        "game_number": str(number),
                        "map": "Summoner's Rift",
                        "patch": g.patch,
                        "started_at": _iso(start),
                        "finished": "True",
                        "winner_team_id": g.team(g.winner).tid,
                        "team1_id": g.blue.tid,
                        "team1_name": g.blue.name,
                        "team1_side": "blue",
                        "team1_score": "0",
                        "team2_id": g.red.tid,
                        "team2_name": g.red.name,
                        "team2_side": "red",
                        "team2_score": "0",
                        "session": "1",
                        "session_valid": str(g.valid),
                    }
                )
                for side in ("blue", "red"):
                    team = g.team(side)
                    for player, champion in zip(team.players, g.picks[side], strict=True):
                        rosters.append(
                            {
                                "title": "lol",
                                "series_id": series.sid,
                                "game_id": g.gid,
                                "game_number": str(number),
                                "team_id": team.tid,
                                "team_name": team.name,
                                "side": side,
                                "player_id": player.pid,
                                "player_name": player.name,
                                "character_id": new_id(),
                                "character_name": champion,
                                "participation_status": "active",
                                "session": "1",
                            }
                        )
        games += self.extra_rows
        teams = [
            {"title": "lol", "team_id": t.tid, "name": t.name, "other_names": ""}
            for t in self.teams().values()
        ]
        players = [
            {"title": "lol", "player_id": p.pid, "name": p.name}
            for t in self.teams().values()
            for p in t.players
        ]
        _csv(self.root / "meta/games.csv", games)
        _csv(self.root / "meta/rosters.csv", rosters)
        _csv(self.root / "meta/teams.csv", teams)
        _csv(self.root / "meta/players.csv", players)
        _csv(self.root / "lol/series.csv", series_rows)

    def _write_feed(self, series: FakeSeries) -> None:
        events: list[Json] = []
        for number, g in enumerate(series.games, 1):
            events += FeedWriter(g, number).events()
        path = self.root / f"lol/events_{series.sid}_grid.jsonl.zst"
        with zstd.open(path, "wt", encoding="utf-8") as out:
            for chunk in itertools.batched(events, 7, strict=False):
                out.write(json.dumps({"seriesId": series.sid, "events": list(chunk)}) + "\n")


class FeedWriter:
    def __init__(self, g: FakeGame, number: int) -> None:
        self.g = g
        self.number = number

    def _player(self, side: str, i: int, t: int, *, full: bool) -> Json:
        g, role = self.g, ROLES[i]
        player = g.team(side).players[i]
        spot = role
        if side in g.swap and t <= SWAP_UNTIL_S and role in {"top", "bot", "support"}:
            spot = "bot" if role == "top" else "top"
        x, y = ROLE_SPOT[spot]
        if side == "red":
            x, y = 14870 - y, 14870 - x  # mirror across the anti-diagonal keeps the half
        if t <= START_S:
            x, y = (500.0, 500.0) if side == "blue" else (14370.0, 14370.0)  # fountain
        elif role == "jungle" and 20 < t <= 80 and side in g.invade:
            x, y = (10000.0, 10000.0) if side == "blue" else (4870.0, 4870.0)
        elif role == "jungle" and t <= 120 and side in g.jungle_top:
            x, y = (3000.0, 9000.0) if g.jungle_top[side] else (9000.0, 3000.0)
        worth = 500 + 300 * t / 60
        if t >= 900 and player.name in g.gold_15:
            worth = g.gold_15[player.name]
        out: Json = {
            "id": player.pid,
            "name": player.name,
            "netWorth": worth,
            "experiencePoints": 200.0 * t / 60,
            "position": {"x": x, "y": y},
        }
        if full:
            minions, neutral = ROLE_FARM[role]
            minutes = t / 60
            out |= {
                "character": {"name": g.picks[side][i], "id": new_id()},
                "visionScore": 1.0 * minutes,
                "damagePercentage": 20.0,
                "unitKills": [
                    {"unitName": "minion", "count": int(minions * minutes)},
                    {"unitName": "neutralMinion", "count": int(neutral * minutes)},
                    {
                        "unitName": "ward",
                        "count": g.wards.get(side, 0) // 5 if t >= g.minutes * 60 else 0,
                    },
                ],
            }
        return out

    def _state(self, t: int, *, full: bool, end: bool = False) -> Json:
        g = self.g
        teams = []
        for side in ("blue", "red"):
            team: Json = {
                "id": g.team(side).tid,
                "side": side,
                "players": [self._player(side, i, t, full=full) for i in range(5)],
            }
            if end:
                team |= {
                    "won": g.winner == side,
                    "firstKill": side == "blue",
                    "objectives": [
                        {
                            "id": "destroyTower",
                            "type": "destroyTower",
                            "completionCount": 3,
                            "completedFirst": g.first_tower == side,
                        },
                    ],
                }
            teams.append(team)
        state: Json = {
            "id": self.g.gid,
            "sequenceNumber": self.number,
            "clock": {"currentSeconds": t},
            "teams": teams,
        }
        if full and t > 0:
            state["draftActions"] = [
                {
                    "sequenceNumber": seq,
                    "type": kind,
                    "drafter": {"id": g.team(side).tid, "type": "team"},
                    "draftable": {"type": "character", "name": champion},
                }
                for seq, (kind, side, champion) in enumerate(g.draft(), 1)
                if champion is not None
            ]
        return {"games": [state]}

    def _event(
        self, etype: str, t: int, *, full: bool = False, end: bool = False, **parts: Json
    ) -> Json:
        return {
            "id": new_id(),
            "type": etype,
            "action": etype.split("-")[1],
            "includesFullState": full,
            "seriesState": self._state(t, full=full, end=end),
            **parts,
        }

    def _level(self, pid: str, tid: str, t: int) -> Json:
        return {
            "id": new_id(),
            "type": "player-completed-increaseLevel",
            "action": "completed",
            "actor": {"type": "player", "id": pid, "state": {"teamId": tid}},
            "target": {"state": {"completionCount": 1 if t == 90 else 6}},
            "seriesState": self._state(t, full=False),
        }

    # every player buys boots and two finished items and uses his ultimate twice
    def _builds(self) -> list[Json]:
        steps = [("purchased-item", t, name) for name, t in PURCHASES.items()]
        steps += [("used-ability", t, "any-r") for t in (450, 600)]
        return [
            {
                "id": new_id(),
                "type": f"player-{what}",
                "action": what.split("-")[0],
                "actor": {
                    "type": "player",
                    "id": player.pid,
                    "state": {"teamId": self.g.team(side).tid},
                },
                "target": {"id": name, "state": {"id": name, "name": name}},
                "seriesState": {"games": [{"id": self.g.gid, "clock": {"currentSeconds": t}}]},
            }
            for side in ("blue", "red")
            for player in self.g.team(side).players
            for what, t, name in steps
        ]

    # a purchase names the item; the later loss (no name, like GRID) is the placement
    def _control_wards(self) -> list[Json]:
        out: list[Json] = []
        for side, (own, enemy) in self.g.control_wards.items():
            player = self.g.team(side).players[4]
            spots = [(4000.0, 5000.0)] * own + [(10000.0, 9000.0)] * enemy
            if side == "red":
                spots = [(14870 - y, 14870 - x) for x, y in spots]
            for k, (x, y) in enumerate(spots):
                actor = {
                    "type": "player",
                    "id": player.pid,
                    "state": {
                        "teamId": self.g.team(side).tid,
                        "game": {"position": {"x": x, "y": y}},
                    },
                }
                item = {"type": "item", "id": CONTROL_WARD_ID, "state": {"id": CONTROL_WARD_ID}}
                clock = {"games": [{"id": self.g.gid, "clock": {"currentSeconds": 300 + k}}]}
                named = item | {"state": {"id": CONTROL_WARD_ID, "name": "Control Ward"}}
                out += [
                    {
                        "id": new_id(),
                        "type": "player-purchased-item",
                        "action": "purchased",
                        "actor": actor,
                        "target": named,
                        "seriesState": clock,
                    },
                    {
                        "id": new_id(),
                        "type": "player-lost-item",
                        "action": "lost",
                        "actor": actor,
                        "target": item,
                        "seriesState": clock,
                    },
                ]
        return out

    def _actions(self) -> list[Json]:
        out: list[Json] = []
        acts: list[tuple[str, str, int, str | None]] = [
            (side, "team-destroyed-tower", t, tower) for side, tower, t in self.g.towers
        ]
        acts += [
            (side, f"team-completed-destroyTurretPlate{lane.title()}", t, None)
            for side, lane, t in self.g.plates
        ]
        acts += [
            (side, f"player-completed-destroyTurretPlate{lane.title()}", t, None)
            for side, lane, t in self.g.player_plates
        ]
        acts += [(side, "player-killed-player", t, None) for side, t in self.g.kills] + [
            (side, f"player-completed-slay{kind}", t, None) for side, kind, t in self.g.monsters
        ]
        for side, etype, t, tower in acts:
            taker = self.g.team(side).players[1]
            if etype.startswith("team-completed-destroyTurretPlate"):
                out.append(
                    {
                        "id": new_id(),
                        "type": etype,
                        "action": "completed",
                        "actor": {"type": "team", "id": self.g.team(side).tid, "state": {}},
                        "target": {"type": etype.split("-")[2]},
                        "seriesState": {
                            "games": [{"id": self.g.gid, "clock": {"currentSeconds": t}}]
                        },
                    }
                )
                continue
            if tower:
                out.append(
                    {
                        "id": new_id(),
                        "type": etype,
                        "action": "destroyed",
                        "actor": {"type": "team", "id": self.g.team(side).tid, "state": {}},
                        "target": {"type": "tower", "id": tower},
                        "seriesState": {
                            "games": [{"id": self.g.gid, "clock": {"currentSeconds": t}}]
                        },
                    }
                )
                continue
            other = "red" if side == "blue" else "blue"
            victim = self.g.team(other).players[2]
            out.append(
                {
                    "id": new_id(),
                    "type": etype,
                    "action": etype.split("-")[1],
                    "actor": {
                        "type": "player",
                        "id": taker.pid,
                        "state": {
                            "teamId": self.g.team(side).tid,
                            "game": {"position": {"x": 7000.0, "y": 7000.0}},
                        },
                        "stateDelta": {
                            "game": {
                                "killAssistsReceivedFromPlayer": [
                                    {"playerId": self.g.team(side).players[2].pid}
                                ]
                            }
                        },
                    },
                    "target": {"type": etype.split("-")[2]}
                    if etype != "player-killed-player"
                    else {
                        "type": "player",
                        "id": victim.pid,
                        "state": {
                            "teamId": self.g.team(other).tid,
                            "game": {"position": {"x": 7400.0, "y": 7400.0}},
                        },
                    },
                    "seriesState": {"games": [{"id": self.g.gid, "clock": {"currentSeconds": t}}]},
                }
            )
        return out

    def events(self) -> list[Json]:
        g = self.g
        out = [self._event("series-started-game", 0, full=True)]
        for kind, side, champion in g.draft():
            if champion is None:
                continue
            verb = "picked" if kind == "pick" else "banned"
            out.append(
                {
                    "id": new_id(),
                    "type": f"team-{verb}-character",
                    "action": verb,
                    "actor": {"type": "team", "id": g.team(side).tid},
                    "target": {"type": "character", "state": {"name": champion}},
                }
            )
        end = int(g.minutes * 60)
        for t in range(5, min(end, 960), 5):
            out.append(self._event("game-ticked-clock", t, full=t % 300 == 0))
            if t in {90, 500}:
                out.extend(
                    self._level(p.pid, g.team(side).tid, t)
                    for side in ("blue", "red")
                    for p in g.team(side).players
                )
        out += self._builds()
        out += self._control_wards()
        out += self._actions()
        for side, count in g.dragons.items():
            for k in range(count):
                taker = g.team(side).players[1]
                out.append(
                    {
                        "id": new_id(),
                        "type": "player-completed-slayOceanDrake",
                        "action": "completed",
                        "actor": {
                            "type": "player",
                            "id": taker.pid,
                            "state": {"teamId": g.team(side).tid},
                        },
                        "seriesState": {
                            "games": [
                                {
                                    "id": g.gid,
                                    "clock": {
                                        "currentSeconds": 600
                                        + 300 * k
                                        + (0 if side == "blue" else 1)
                                    },
                                }
                            ]
                        },
                    }
                )
        out.append(self._event("team-won-game", end, full=True, end=True))
        return out


def _iso(when: datetime) -> str:
    return when.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def _csv(path: Path, rows: list[dict[str, str]]) -> None:
    if not rows:
        path.write_text("")
        return
    keys = list(dict.fromkeys(k for row in rows for k in row))
    with path.open("w", newline="", encoding="utf-8") as out:
        writer = csv.DictWriter(out, fieldnames=keys)
        writer.writeheader()
        writer.writerows(rows)


# the app database exported from the grid's build database, as the settings that point at it
def exported_app(grid: FakeGrid) -> Settings:
    out = grid.root / "app.duckdb"
    build = build_of(grid)
    try:
        assert export.run(build, out).issues == ()
    finally:
        build.dispose()
    return replace(Settings.from_env(), app_db=out)


# the draft counters of the world's exported app database
def counters_of(grid: FakeGrid) -> CounterDao:
    return CounterDao(connect(exported_app(grid).app_db, read_only=True))


# the grid's files ingested into its build database
def build_of(grid: FakeGrid) -> Engine:
    grid.write()
    ingest(grid.root, grid.root / "build.duckdb", workers=1)
    return connect(grid.root / "build.duckdb", read_only=True)


A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)


# twelve days of Alpha Esports against Beta, two games a day: the API and e2e world
def two_team_league(root: Path) -> FakeGrid:
    a, b = FakeTeam.of("Alpha Esports"), FakeTeam.of("Beta")
    grid = FakeGrid(root)
    for i in range(12):
        grid.add(
            "LEC - Spring 2026",
            START + timedelta(days=i),
            game(a, b, A5, B5, winner="blue" if i % 3 else "red"),
            game(b, a, B5, A5),
        )
    return grid


def unpacked(rows: dict[str, list[dict[str, Any]]]) -> dict[str, list[dict[str, Any]]]:
    # the export workers hand their answers over as zstd frames
    return {
        t: [
            {**r, "payload": json.loads(unpack(r["payload"]))}
            if isinstance(r.get("payload"), bytes)
            else r
            for r in rs
        ]
        for t, rs in rows.items()
    }
