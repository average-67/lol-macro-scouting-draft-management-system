from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from functools import partial
from typing import TYPE_CHECKING, Any

from sqlalchemy import text

from lol_draft.core.draft.pools import ROLES
from lol_draft.core.maps import IMAGE_X, IMAGE_Y
from lol_draft.core.rules import SERVED
from lol_draft.core.windows import slug
from lol_draft.dao import tables as t
from lol_draft.dao.store import connect
from lol_draft.schemas.checks.evaluation import Evaluation, TestNote

if TYPE_CHECKING:
    from collections.abc import Callable, Sequence

    from lol_draft.dao.store import Store

type Row = dict[str, Any]
NO_FACTS = dict.fromkeys(("country", "region", "colour"))
type Open = Callable[[World], Store]

START = datetime(2026, 1, 10, tzinfo=UTC)
PICKS = {True: (7, 10, 11, 18, 19), False: (8, 9, 12, 17, 20)}
BANS = {True: (1, 3, 5, 14, 16), False: (2, 4, 6, 13, 15)}
A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]

PLAYER = {
    "gold_10": 3200.0,
    "gold_20": 8000.0,
    "cs_15": 8.0,
    "cs_at_10": 70.0,
    "cs_at_15": 110.0,
    "cs_at_20": 150.0,
    "xp_at_10": 3000.0,
    "xp_at_15": 5000.0,
    "xp_at_20": 7000.0,
    "vision_score": 30.0,
    "wards_cleared": 5,
    "damage_share": 0.2,
    "kills": 2,
    "deaths": 1,
    "assists": 4,
    "team_kills": 10,
    "cs": 240,
    "gold": 12000,
    "damage": 90000,
    "damage_taken": 24000,
    "enemy_half": 0.4,
}
TEAM = {
    "dragons": 2,
    "dragons_total": 4,
    "first_herald": False,
    "first_blood": False,
    "first_blood_at": None,
    "first_grubs": False,
    "control_wards": 4,
    "wards_bought": 4,
    "objectives": [],
    "plates": [],
    "wards_cleared": 10,
    "vision_score": 60.0,
}


@dataclass
class Side:
    team: str
    picks: list[str]
    bans: list[str] = field(default_factory=list)
    top_start: bool | None = True
    gold_15: float = 5000.0
    towers: list[str] = field(default_factory=list)
    lead: dict[int, float] = field(default_factory=dict)
    takes: list[tuple[Any, ...]] = field(default_factory=list)
    wards: Sequence[tuple[float, float, int]] = ()
    kills: Sequence[tuple[float, ...]] = ()
    deaths: Sequence[tuple[float, ...]] = ()
    ward_spots: Sequence[tuple[float, ...]] = ()
    extra: Row = field(default_factory=dict)
    stats: dict[str, Row] = field(default_factory=dict)


@dataclass
class World:
    games: list[Row] = field(default_factory=list)
    draft: list[Row] = field(default_factory=list)
    players: list[Row] = field(default_factory=list)
    teams: list[Row] = field(default_factory=list)
    gold_leads: list[Row] = field(default_factory=list)
    takes: list[Row] = field(default_factory=list)
    wards: list[Row] = field(default_factory=list)
    spots: list[Row] = field(default_factory=list)
    purchases: list[Row] = field(default_factory=list)
    runes: list[Row] = field(default_factory=list)
    ultimates: list[Row] = field(default_factory=list)
    levels: list[Row] = field(default_factory=list)
    names: dict[str, str] = field(default_factory=dict)
    untracked: set[str] = field(default_factory=set)
    facts: dict[str, Row] = field(default_factory=dict)
    places: dict[str, Row] = field(default_factory=dict)
    tactics: list[Row] = field(default_factory=list)
    barons: list[Row] = field(default_factory=list)
    assist_pairs: list[Row] = field(default_factory=list)
    kills: list[Row] = field(default_factory=list)
    movement: list[Row] = field(default_factory=list)
    planned: list[Row] = field(default_factory=list)
    record_checks: list[Row] = field(default_factory=list)
    evaluation: Evaluation | None = None
    series: dict[str, int] = field(default_factory=dict)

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
        patch: str | None = "16.1",
        first_pick: str = "blue",
        minutes: float = 30.0,
        when: datetime | None = None,
        detail: bool = True,
    ) -> int:
        game = len(self.games) + 1
        when = when or START + timedelta(hours=game - 1)
        sides = {"blue": blue, "red": red}
        name = series or f"series of game {game}"
        self.games.append(
            {
                "game": game,
                "series": self.series.setdefault(name, len(self.series) + 1),
                "game_number": number,
                "event": event,
                "event_key": slug(event),
                "league": league,
                "season": season,
                "patch": patch,
                "started_at": when,
                "blue": blue.team,
                "red": red.team,
                "winner": sides[winner].team,
                "first_pick_team": sides[first_pick].team,
                "minutes": minutes,
                "stage": "Playoffs",
                "best_of": 3,
                "detail": detail,
            }
        )
        for side, s in sides.items():
            self.names.setdefault(s.team, s.team.upper())
            shared = {"game": game, "team": s.team, "started_at": when, "detail": detail}
            self._draft(shared, s, first=side == first_pick)
            self._players(shared | {"win": side == winner}, s)
            row = shared | {"win": side == winner, "side": side, "minutes": minutes}
            self.teams.append(
                row
                | TEAM
                | {
                    "first_tower": bool(s.towers),
                    "first_dragon": side == "blue",
                    "towers": s.towers,
                    "gold_15": s.gold_15 * 5,
                    "jungle_top_start": s.top_start,
                }
                | s.extra
            )
            self._events({"game": game, "team": s.team}, side, s)
        a, b = self.teams[-2:]
        for mine, other in ((a, b), (b, a)):
            mine["tower_count"] = len(mine["towers"])
            mine["towers_total"] = len(mine["towers"]) + len(other["towers"])
        return game

    def _draft(self, shared: Row, s: Side, *, first: bool) -> None:
        steps = [
            *((seq, "ban", ch, None) for seq, ch in zip(BANS[first], s.bans, strict=False)),
            *(
                (seq, "pick", ch, role)
                for seq, ch, role in zip(PICKS[first], s.picks, ROLES, strict=True)
            ),
        ]
        self.draft += [
            shared
            | {
                "seq": seq,
                "kind": kind,
                "champion": champion,
                "role": role,
                "phase": 1 if seq <= 12 else 2,
            }
            for seq, kind, champion, role in steps
        ]

    def _players(self, shared: Row, s: Side) -> None:
        self.players += [
            shared
            | PLAYER
            | {
                "player": f"{s.team}-{role}",
                "name": f"{s.team}{role}",
                "champion": champion,
                "role": role,
                "gold_15": s.gold_15,
            }
            | s.stats.get(role, {})
            for champion, role in zip(s.picks, ROLES, strict=True)
        ]

    def _events(self, shared: Row, side: str, s: Side) -> None:
        self.gold_leads += [shared | {"minute": m, "gold_lead": v} for m, v in s.lead.items()]
        for kind, at, lane, dragon in ((*take, None, None)[:4] for take in s.takes):
            what = {"t": at, "kind": kind, "player": None, "lane": lane, "dragon": dragon}
            self.takes.append(shared | what)
        self.wards += [shared | {"t": at, "x": x, "y": y} for x, y, at in s.wards]
        for kind, places in (("kill", s.kills), ("death", s.deaths), ("ward", s.ward_spots)):
            self.spots += [
                shared
                | {
                    "kind": kind,
                    "side": side,
                    "t": int((*place, 300)[2]),
                    "x": place[0] * IMAGE_X[1] + IMAGE_X[0],
                    "y": 1 - (place[1] * IMAGE_Y[1] + IMAGE_Y[0]),
                    "view_x": place[0],
                    "view_y": place[1],
                }
                for place in places
            ]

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
        who = {"game": len(self.games), "player": f"{team}-{role}"}
        bought = [(at, item, "finished") for at, item in items]
        bought += [(*boots, "boots")] if boots else []
        self.purchases += [
            who | {"t": at, "item": item, "item_id": "3078", "item_kind": kind}
            for at, item, kind in bought
        ]
        self.runes += [who | {"rune": r} for r in runes]
        self.ultimates += [who | {"t": at} for at in ultimates]
        self.levels += [who | {"level": n, "t": at} for n, at in (levels or {}).items()]

    def save(self, url: str) -> None:
        rows = {
            t.games: self.games,
            t.record_checks: self.record_checks,
            t.draft: self.draft,
            t.player_games: self.players,
            t.team_games: self.teams,
            t.gold_leads: self.gold_leads,
            t.takes: self.takes,
            t.ward_places: self.wards,
            t.spots: self.spots,
            t.purchases: self.purchases,
            t.runes: self.runes,
            t.ultimates: self.ultimates,
            t.level_ups: self.levels,
            t.tactics: self.tactics,
            t.barons: self.barons,
            t.assist_pairs: self.assist_pairs,
            t.kills: self.kills,
            t.movement: self.movement,
            t.planned: self.planned,
            t.teams: [
                {"team": team, "name": name, "tracked": team not in self.untracked, "tag": team[:4]}
                | NO_FACTS
                | self.facts.get(team, {})
                for team, name in self.names.items()
            ],
            t.players: [{"player": p} | place for p, place in self.places.items()],
            t.versions: [{"load": 1, "evaluation": 1 if self.evaluation else None}],
        }
        if self.evaluation:
            rows[t.evaluations] = [{"id": 1, "result": self.evaluation.model_dump(mode="json")}]
        engine = connect(url, read_only=False)
        try:
            with engine.begin() as db:
                db.execute(text("create schema api"))
                db.execute(text("create schema data_loading"))
                t.metadata.create_all(db)
                for table, found in rows.items():
                    if found:
                        db.execute(table.insert(), found)
        finally:
            engine.dispose()


def served_evaluation() -> Evaluation:
    notes = [TestNote(key=k, evidence=e) for k, e in SERVED.items()]
    return Evaluation(rows=[], by_step=[], tests=notes)


def two_team_league() -> World:
    world = World(names={"alpha-esports": "Alpha Esports", "beta": "Beta"})
    a, b = "alpha-esports", "beta"
    bans = {a: ["Zed", "Yone", "Kayn", "Lux", "Zac"], b: ["Zeri", "Ashe", "Olaf", "Sion", "Bard"]}
    for i in range(12):
        game = partial(world.game, series=f"day {i}", event="LEC - Spring 2026", league="LEC")
        when = datetime(2026, 3, 1, tzinfo=UTC) + timedelta(days=i)
        ours, theirs = Side(a, A5, bans[a]), Side(b, B5, bans[b])
        game(ours, theirs, winner="blue" if i % 3 else "red", when=when)
        game(theirs, ours, number=2, when=when + timedelta(hours=1))
    return world
