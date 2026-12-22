# A build database written from rows made in code: the feature services' test world, without the
# feed parser. Each game gets both teams' draft, players and team rows with plain defaults.

from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft import ROLES
from lol_draft.dao.build_store import write
from lol_draft.dao.engine import connect

if TYPE_CHECKING:
    from collections.abc import Callable, Sequence
    from pathlib import Path

    from sqlalchemy import Connection, Engine

type Connect = Callable[["BuildDb"], Connection]  # the services tests' fixture

START = datetime(2026, 1, 10, tzinfo=UTC)
# pick seq per team slot in draft order (A picks first): 7, 10, 11, 18, 19 and 8, 9, 12, 17, 20
PICKS_A = (7, 10, 11, 18, 19)
PICKS_B = (8, 9, 12, 17, 20)
BANS_A = (1, 3, 5, 14, 16)
BANS_B = (2, 4, 6, 13, 15)


@dataclass
class Side:
    team: str
    picks: list[str]
    bans: list[str] = field(default_factory=list)
    top_start: bool | None = True
    scuttle: str | None = "bot"
    gold_15: float = 5000.0
    towers: list[str] = field(default_factory=list)
    lead: dict[int, float] = field(default_factory=dict)  # checkpoint minute -> team gold lead
    takes: list[tuple[Any, ...]] = field(default_factory=list)  # (kind, seconds[, lane, tier])
    wards: Sequence[tuple[float, float, int]] = ()  # Control Wards placed: own view x, y, seconds
    kills: Sequence[tuple[float, ...]] = field(default_factory=list)  # view x, y, seconds (300)
    extra: dict[str, Any] = field(default_factory=dict)
    stats: dict[str, dict[str, Any]] = field(default_factory=dict)  # role -> player column values


@dataclass
class BuildDb:
    games: list[dict[str, Any]] = field(default_factory=list)
    draft: list[dict[str, Any]] = field(default_factory=list)
    players: list[dict[str, Any]] = field(default_factory=list)
    teams: list[dict[str, Any]] = field(default_factory=list)
    checkpoints: list[dict[str, Any]] = field(default_factory=list)
    takes: list[dict[str, Any]] = field(default_factory=list)
    wards: list[dict[str, Any]] = field(default_factory=list)
    trades: list[dict[str, Any]] = field(default_factory=list)
    held: list[dict[str, Any]] = field(default_factory=list)
    ultimates: list[dict[str, Any]] = field(default_factory=list)
    levels: list[dict[str, Any]] = field(default_factory=list)
    inhibitors: list[dict[str, Any]] = field(default_factory=list)
    names: dict[str, str] = field(default_factory=dict)

    def game(
        self,
        blue: Side,
        red: Side,
        *,
        winner: str = "blue",
        number: int = 1,
        series: str | None = None,
        event: str = "LCS 2026 Spring",
        league: str = "LCS",
        season: int | None = 2026,
        first_pick: str = "blue",
        minutes: float = 30.0,
        when: datetime | None = None,
    ) -> None:
        i = len(self.games)
        gid = f"g{i}"
        when = when or START + timedelta(hours=i)
        sides = {"blue": blue, "red": red}
        self.games.append(
            {
                "game": gid,
                "series": series or f"s{i}",
                "game_number": number,
                "event": event,
                "league": league,
                "split": event,
                "season": season,
                "stage": "Regular",
                "patch": "16.1",
                "started_at": when,
                "blue": blue.team,
                "red": red.team,
                "winner": sides[winner].team,
                "first_pick_team": sides[first_pick].team,
                "minutes": minutes,
                "source": "grid",
            }
        )
        for name, s in sides.items():
            self.names.setdefault(s.team, s.team.upper())
            first = name == first_pick
            picks, bans = (PICKS_A, BANS_A) if first else (PICKS_B, BANS_B)
            for seq, champion in zip(bans, s.bans, strict=False):
                self._draft(
                    gid=gid,
                    when=when,
                    seq=seq,
                    kind="ban",
                    team=s.team,
                    champion=champion,
                    role=None,
                )
            for seq, champion, role in zip(picks, s.picks, ROLES, strict=True):
                self._draft(
                    gid=gid,
                    when=when,
                    seq=seq,
                    kind="pick",
                    team=s.team,
                    champion=champion,
                    role=role,
                )
                self.players.append(
                    {
                        "game": gid,
                        "team": s.team,
                        "player": f"{s.team}-{role}",
                        "name": f"{s.team}{role}",
                        "champion": champion,
                        "game_role": role,
                        "gold_15": s.gold_15,
                        "cs_15": 8.0,
                        "vision_score": 30.0,
                        "wards_cleared": 5,
                        "damage_share": 0.2,
                        "cs_at_10": 70.0,
                        "cs_at_15": 110.0,
                        "cs_at_20": 150.0,
                        "xp_at_10": 3000.0,
                        "xp_at_15": 5000.0,
                        "xp_at_20": 7000.0,
                        "gold_10": 3200.0,
                        "gold_20": 8000.0,
                        "started_at": when,
                        "win": sides[winner] is s,
                        "placeholder": False,
                        "role": role,
                        "position": len(self.players),
                        "source": "grid",
                    }
                    | s.stats.get(role, {})
                )
            self.checkpoints += [
                {"game": gid, "team": s.team, "minute": m, "gold_lead": v, "source": "grid"}
                for m, v in s.lead.items()
            ]
            self.takes += [
                {
                    "game": gid,
                    "t": t,
                    "kind": k,
                    "team": s.team,
                    "lane": lane,
                    "variant": tier,
                    "source": "grid",
                }
                for k, t, lane, tier in ((*take, None, None)[:4] for take in s.takes)
            ]
            self.wards += [
                {
                    "game": gid,
                    "t": t,
                    "kind": "placed",
                    "team": s.team,
                    "spot_x": x,
                    "spot_y": y,
                    "source": "grid",
                }
                for x, y, t in s.wards
            ]
            self.teams.append(
                {
                    "game": gid,
                    "team": s.team,
                    "side": name,
                    "dragons": 2,
                    "dragons_total": 4,
                    "first_tower": bool(s.towers),
                    "first_herald": False,
                    "first_dragon": name == "blue",
                    "first_blood": False,
                    "first_grubs": False,
                    "control_wards": 4,
                    "control_wards_enemy": 1,
                    "first_scuttle": False,
                    "scuttle_side": s.scuttle,
                    "towers": s.towers,
                    "plates": [],
                    "objectives": [],
                    "kill_spots": [
                        {"t": int(k[2]) if len(k) > 2 else 300, "x": k[0], "y": k[1]}
                        | {"player": None, "assists": []}
                        for k in s.kills
                    ],
                    "ward_spots": [],
                    "death_spots": [],
                    "gold_lead": [100.0 if name == winner else -100.0] * 20,
                    "minutes": minutes,
                    "gold_15": s.gold_15 * 5,
                    "wards_cleared": 10,
                    "vision_score": 60.0,
                    "jungle_top_start": s.top_start,
                    "started_at": when,
                    "win": sides[winner] is s,
                    "source": "grid",
                }
                | s.extra
            )

    # one player's build in the last game: finished items, boots, runes, ultimates, levels
    def built(
        self,
        team: str,
        role: str,
        items: Sequence[tuple[int, str]] = (),
        *,
        boots: tuple[int, str] | None = None,
        runes: Sequence[str] = (),
        ultimates: Sequence[int] = (),
        levels: dict[int, int] | None = None,
    ) -> None:
        who = {
            "game": f"g{len(self.games) - 1}",
            "team": team,
            "player": f"{team}-{role}",
            "source": "grid",
        }
        bought = [(t, item, "finished") for t, item in items]
        bought += [(*boots, "boots")] if boots else []
        self.trades += [
            who | {"t": t, "kind": "bought", "item": item, "item_id": "3078", "item_kind": kind}
            for t, item, kind in bought
        ]
        self.held += [who | {"item": r, "rune": r} for r in runes]
        self.ultimates += [who | {"t": t} for t in ultimates]
        self.levels += [who | {"level": n, "t": t} for n, t in (levels or {}).items()]

    def _draft(
        self,
        *,
        gid: str,
        when: datetime,
        seq: int,
        kind: str,
        team: str,
        champion: str,
        role: str | None,
    ) -> None:
        phase = 1 if seq <= 12 else 2
        self.draft.append(
            {
                "game": gid,
                "seq": seq,
                "kind": kind,
                "team": team,
                "champion": champion,
                "phase": phase,
                "role": role,
                "started_at": when,
                "source": "grid",
            }
        )

    def write(self, path: Path) -> Engine:
        names = [{"team": t, "name": n, "source": "grid"} for t, n in self.names.items()]
        tables = {
            "games": self.games,
            "draft": self.draft,
            "players": self.players,
            "teams": self.teams,
            "team_checkpoints": self.checkpoints,
            "objective_takes": self.takes,
            "control_wards": self.wards,
            "item_trades": self.trades,
            "items_held": self.held,
            "ultimates": self.ultimates,
            "level_ups": self.levels,
            "inhibitors": self.inhibitors,
            "names": names,
        }
        write(tables, path)
        return connect(path, read_only=True)
