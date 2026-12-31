import csv
import itertools
import json
from compression import zstd
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any

from grid_loader.read.draft import FIRST, ORDER
from grid_loader.rows.tables import ChampionRow

if TYPE_CHECKING:
    from pathlib import Path

type Json = dict[str, Any]

BLUE_PICKS = ("Aatrox", "Vi", "Ahri", "Jinx", "Nami")
RED_PICKS = ("Gnar", "Sejuani", "Syndra", "Xayah", "Rakan")
BANS = tuple(f"Banned {letter}" for letter in "ABCDEFGHIJ")
CHAMPIONS = [
    ChampionRow(number, name.lower().replace(" ", "-"), name, name.replace(" ", ""), ["Fighter"])
    for number, name in enumerate((*BLUE_PICKS, *RED_PICKS, *BANS), 1)
]
SPOTS = {
    "blue": ((1500, 12500), (4000, 7500), (7300, 7500), (12500, 1500), (12300, 1700)),
    "red": ((2400, 13400), (7400, 10900), (7400, 7600), (13400, 2400), (13200, 2600)),
}
FOUNTAINS = {"blue": (500, 390), "red": (14440, 14310)}
FARM = ((7, 0), (0, 5), (8, 0), (9, 0), (1, 0))
END = 900
CENTRAL_FORMAT = {"name": "best-of-3"}


@dataclass(frozen=True)
class FakeTeam:
    grid_id: str
    name: str

    def players(self) -> list[tuple[str, str]]:
        return [(f"{self.grid_id}-{i}", f"{self.name}{i}") for i in range(5)]


@dataclass(frozen=True)
class FakeMatch:
    grid_id: str
    blue: FakeTeam
    red: FakeTeam
    starts_at: datetime
    event: str = "LCS - Spring 2026"
    stage: str = "Regular Season"
    group: str = "Regular Season"
    winners: tuple[str, ...] = ("blue", "blue")
    is_valid: bool = True
    is_finished: bool = True
    patch: str | None = "16.1.3"
    updated_at: datetime | None = None

    def game_id(self, number: int) -> str:
        return f"{self.grid_id}-game-{number}"

    def sides(self) -> tuple[tuple[str, FakeTeam, tuple[str, ...]], ...]:
        return ("blue", self.blue, BLUE_PICKS), ("red", self.red, RED_PICKS)

    def listed(self) -> Json:
        return {
            "id": self.grid_id,
            "startTimeScheduled": _iso(self.starts_at),
            "updatedAt": _iso(self.updated_at or self.starts_at + timedelta(hours=5)),
            "format": CENTRAL_FORMAT,
            "tournament": {"name": f"{self.event} ({self.stage}: {self.group})"},
            "teams": [{"baseInfo": {"id": t.grid_id, "name": t.name}} for _, t, _ in self.sides()],
        }

    def state(self) -> Json:
        won = {side: self.winners.count(side) for side, _, _ in self.sides()}
        return {
            "id": self.grid_id,
            "valid": self.is_valid,
            "finished": self.is_finished,
            "format": "best-of-3",
            "startedAt": _iso(self.starts_at),
            "teams": [
                {"id": t.grid_id, "name": t.name, "score": won[s]} for s, t, _ in self.sides()
            ],
            "games": [self._final_game(i, side) for i, side in enumerate(self.winners, 1)],
        }

    def draft_actions(self) -> list[Json]:
        picks = {side: iter(champions) for side, _, champions in self.sides()}
        teams = {side: team.grid_id for side, team, _ in self.sides()}
        bans = iter(BANS)
        actions = []
        for number, (kind, turn) in enumerate(ORDER, 1):
            side = "blue" if turn == FIRST else "red"
            champion = next(bans) if kind == "ban" else next(picks[side])
            actions.append(
                {
                    "sequenceNumber": str(number),
                    "type": kind,
                    "drafter": {"id": teams[side], "type": "team"},
                    "draftable": {"type": "character", "name": champion},
                }
            )
        return actions

    def _final_game(self, number: int, winner: str) -> Json:
        return {
            "id": self.game_id(number),
            "sequenceNumber": number,
            "finished": self.is_finished,
            "startedAt": _iso(self.starts_at + timedelta(hours=number)),
            "titleVersion": {"name": self.patch} if self.patch else None,
            "clock": {"currentSeconds": END},
            "draftActions": self.draft_actions(),
            "teams": [self._final_team(*side, winner) for side in self.sides()],
        }

    def _final_team(self, side: str, team: FakeTeam, picks: tuple[str, ...], winner: str) -> Json:
        players = [
            {
                "id": pid,
                "name": name,
                "character": {"name": champion},
                "participationStatus": "active",
                "kills": int((side, i) == ("blue", 2)),
                "deaths": int((side, i) == ("red", 2)),
                "killAssistsGiven": int((side, i) == ("blue", 1)),
                "killAssistsReceivedFromPlayer": [
                    {"playerId": f"{team.grid_id}-1", "killAssistsReceived": 1}
                ]
                if (side, i) == ("blue", 2)
                else [],
                "totalMoneyEarned": 10_000 + i,
                "multikills": [],
                "unitKills": [
                    {"unitName": "minion", "count": 15 * FARM[i][0]},
                    {"unitName": "neutralMinion", "count": 15 * FARM[i][1]},
                ],
            }
            for i, ((pid, name), champion) in enumerate(zip(team.players(), picks, strict=True))
        ]
        done = {"slayInfernalDrake": 1, "destroyTower": 3, "destroyFortifier": 1}
        return {
            "id": team.grid_id,
            "name": team.name,
            "side": side,
            "won": side == winner,
            "firstKill": side == "blue",
            "kills": int(side == "blue"),
            "objectives": [
                {"type": name, "completionCount": count, "completedFirst": True}
                for name, count in done.items()
            ]
            if side == "blue"
            else [],
            "players": players,
        }


@dataclass
class FakeFeed:
    match: FakeMatch
    number: int
    events: list[Json] = field(default_factory=list)

    def write(self) -> list[Json]:
        self._state("series-started-game", 0, is_full=True)
        for t in range(5, END, 5):
            self._state("grid-sampled-game", t, is_full=t % 60 == 0)
            for number, at in ((1, 60), (6, 300)):
                if t == at:
                    self._everyone("completed-increaseLevel", t, {"completionCount": number})
            self._scripted(t)
        self._state("team-won-game", END, is_full=True, is_end=True)
        return self.events

    def _scripted(self, t: int) -> None:
        blue, red = self.match.blue.grid_id, self.match.red.grid_id
        jungler, mid = f"{blue}-1", f"{blue}-2"
        match t:
            case 120:
                self._item("purchased", t, mid, "ward", "Control Ward")
            case 200:
                self._item("lost", t, mid, "ward", None)
            case 250:
                self._item("purchased", t, mid, "force", "Trinity Force")
            case 300:
                self._kill(t, mid, f"{red}-2", jungler)
            case 400:
                self._by(jungler, "completed-slayInfernalDrake", t, {"id": "slayInfernalDrake"})
            case 420 | 430 | 500:
                self._by(mid, "used-ability", t, {"id": "ahri-r", "state": {"name": "ahri-r"}})
            case 600:
                self._by(mid, "destroyed-tower", t, {"id": "red-turret-mid-1"})
                self._by(None, "destroyed-tower", t, {"id": "red-turret-mid-1"})
            case 700:
                self._by(mid, "acquired-statusEffect", t, {"id": "buff"})
            case 750:
                self._by(None, "destroyed-fortifier", t, {"id": "red-inhibitor-mid"})
            case 800:
                self._by(mid, "lost-statusEffect", t, {"id": "buff"})
            case 890 | 895:
                turret = f"red-turret-base-{(t - 885) // 5}"
                self._by(None, "destroyed-tower", t, {"id": turret})

    def _state(self, kind: str, t: int, *, is_full: bool, is_end: bool = False) -> None:
        final = self.match.state()["games"][self.number - 1]
        teams = []
        for (side, team, picks), last in zip(self.match.sides(), final["teams"], strict=True):
            players = []
            for i, (pid, name) in enumerate(team.players()):
                x, y = FOUNTAINS[side] if t <= 20 else SPOTS[side][i]
                player: Json = {
                    "id": pid,
                    "name": name,
                    "alive": True,
                    "position": {"x": x + i, "y": y},
                    "netWorth": 500 + 5 * t,
                    "experiencePoints": 3 * t,
                }
                if is_full:
                    units = zip(("minion", "neutralMinion"), FARM[i], strict=True)
                    player |= {
                        "character": {"name": picks[i]},
                        "visionScore": t / 60,
                        "unitKills": [{"unitName": u, "count": n * t // 60} for u, n in units],
                        "inventory": {"items": self._held(pid, t)},
                    }
                players.append(player)
            known = {"id": team.grid_id, "side": side, "players": players}
            teams.append(last if is_end else known)
        game = {"id": self.match.game_id(self.number), "clock": {"currentSeconds": t}}
        if is_full:
            game["draftActions"] = final["draftActions"]
        self._add(kind, None, None, includesFullState=is_full, state=game | {"teams": teams})

    def _held(self, pid: str, t: int) -> list[Json]:
        has = pid == f"{self.match.blue.grid_id}-2" and t >= 250
        return [{"id": "force", "name": "Trinity Force"}] if has else []

    def _everyone(self, kind: str, t: int, state: Json) -> None:
        for _, team, _ in self.match.sides():
            for pid, _ in team.players():
                self._by(pid, kind, t, {"id": "level", "state": state})

    def _item(self, verb: str, t: int, pid: str, item: str, name: str | None) -> None:
        self._by(pid, f"{verb}-item", t, {"id": item, "state": {"name": name} if name else {}})

    def _kill(self, t: int, killer: str, victim: str, helper: str) -> None:
        place = {"position": {"x": 7350, "y": 7550}}
        target = {
            "id": victim,
            "state": {
                "teamId": victim.split("-", maxsplit=1)[0],
                "game": place | {"respawnClock": {"currentSeconds": 12}},
            },
        }
        self._by(killer, "killed-player", t, target, helpers=[{"playerId": helper}])

    def _by(
        self, pid: str | None, kind: str, t: int, target: Json, helpers: list[Json] | None = None
    ) -> None:
        if pid is None:
            actor: Json = {"type": "team", "id": self.match.blue.grid_id, "state": {}}
        else:
            place = {"game": {"position": {"x": 7300, "y": 7500}}}
            actor = {
                "type": "player",
                "id": pid,
                "state": {"teamId": pid.split("-")[0]} | place,
                "stateDelta": {"game": {"killAssistsReceivedFromPlayer": helpers or []}},
            }
        game = {"id": self.match.game_id(self.number), "clock": {"currentSeconds": t}}
        self._add(f"{actor['type']}-{kind}", actor, target, state=game)

    def _add(
        self, kind: str, actor: Json | None, target: Json | None, state: Json, **more: Any
    ) -> None:
        series = {"id": self.match.grid_id, "format": "best-of-3", "games": [state]}
        event = {"type": kind, "actor": actor or {}, "target": target or {}, "seriesState": series}
        self.events.append(event | more)


def write_hackathon(folder: Path, matches: list[FakeMatch]) -> None:
    (folder / "meta").mkdir(parents=True, exist_ok=True)
    (folder / "lol").mkdir(exist_ok=True)
    teams = {t.grid_id: t for m in matches for _, t, _ in m.sides()}
    games = [(m, i, m.winners[i - 1]) for m in matches for i in range(1, len(m.winners) + 1)]
    _csv(
        folder / "lol/series.csv",
        [
            {
                "series_id": m.grid_id,
                "event": m.event,
                "stage": m.stage,
                "scheduled_start": _iso(m.starts_at),
                "file": f"lol/events_{m.grid_id}_grid.jsonl.zst",
            }
            for m in matches
        ],
    )
    _csv(
        folder / "meta/games.csv",
        [
            {
                "title": "lol",
                "series_id": m.grid_id,
                "game_id": m.game_id(number),
                "game_number": number,
                "patch": ".".join((m.patch or "").split(".")[:2]),
                "started_at": _iso(m.starts_at + timedelta(hours=number)),
                "winner_team_id": (m.blue if winner == "blue" else m.red).grid_id,
                "team1_id": m.blue.grid_id,
                "team1_side": "blue",
                "team2_id": m.red.grid_id,
                "session_valid": m.is_valid,
            }
            for m, number, winner in games
        ],
    )
    _csv(
        folder / "meta/rosters.csv",
        [
            {
                "title": "lol",
                "game_id": m.game_id(number),
                "team_id": team.grid_id,
                "player_id": pid,
                "player_name": name,
                "character_name": champion,
            }
            for m, number, _ in games
            for _, team, picks in m.sides()
            for (pid, name), champion in zip(team.players(), picks, strict=True)
        ],
    )
    _csv(
        folder / "meta/teams.csv",
        [{"title": "lol", "team_id": t.grid_id, "name": t.name} for t in teams.values()],
    )
    names = {f"{m.event} ({m.stage}: {m.group})" for m in matches}
    _csv(
        folder / "meta/tournaments.csv",
        [{"title": "lol", "tournament_name": name} for name in sorted(names)],
    )
    for match in matches:
        events = [
            event
            for number in range(1, len(match.winners) + 1)
            for event in FakeFeed(match, number).write()
        ]
        with zstd.open(folder / f"lol/events_{match.grid_id}_grid.jsonl.zst", "wt") as out:
            for some in itertools.batched(events, 7, strict=False):
                out.write(json.dumps({"events": some}) + "\n")
            ended = {"type": "tournament-ended-series", "seriesState": match.state()}
            out.write(json.dumps({"events": [ended]}) + "\n")


def write_open_access(folder: Path, matches: list[FakeMatch], listed_at: datetime) -> None:
    (folder / "lol/state").mkdir(parents=True, exist_ok=True)
    (folder / "lol/schema").mkdir(exist_ok=True)
    (folder / "lol/schema/state-v1.abc.selection").write_text("id finished")
    (folder / "lol/sync.json").write_text(json.dumps({"listed_at": listed_at.isoformat()}))
    _pack(folder / "lol/catalog.json.zst", {"series": {m.grid_id: m.listed() for m in matches}})
    for match in matches:
        if match.starts_at < listed_at:
            answer = {"data": {"seriesState": match.state()}}
            _pack(folder / f"lol/state/{match.grid_id}.json.zst", answer)


def day(month: int, number: int, year: int = 2026) -> datetime:
    return datetime(year, month, number, 12, tzinfo=UTC)


def _pack(path: Path, value: Json) -> None:
    with zstd.open(path, "wt", encoding="utf-8") as out:
        json.dump(value, out)


def _csv(path: Path, rows: list[Json]) -> None:
    with path.open("w", newline="", encoding="utf-8") as out:
        writer = csv.DictWriter(out, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def _iso(at: datetime) -> str:
    return at.strftime("%Y-%m-%dT%H:%M:%SZ")
