from collections import defaultdict
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any

from lol_draft.ingest import metrics, timeline
from lol_draft.ingest.align import align
from lol_draft.ingest.rows import DraftStep, GameRows, PlayerFeed, Spot, TeamFeed
from lol_draft.ingest.stream import merge_into, read_events

if TYPE_CHECKING:
    from pathlib import Path

    from lol_draft.ingest.metrics import Farm, Frame, Lane, Monster, Point, Sample, Worth
    from lol_draft.ingest.stream import Event, Json

GOLD_10_S, GOLD_10_STALE_S = 600, 540
PLATE = "-completed-destroyTurretPlate"  # team-... or player-... event
START_S = 20  # first positions: the players stand at their fountain
CONTROL_WARD = "Control Ward"
PURCHASE = "player-purchased-item"
SALE = "player-sold-item"
ABILITY = "player-used-ability"
ULTIMATE = "-r"  # an ability is named "ahri-r"
INHIBITOR_FALLS = {"team-destroyed-fortifier", "player-destroyed-fortifier"}
INHIBITOR_BACK = "game-respawned-fortifier"
DRAFT_EVENTS = {"team-picked-character": "pick", "team-banned-character": "ban"}
DRAGON_SUFFIX = timeline.DRAGON_SUFFIX
ELDER = "player-completed-slayElderDragon"
EARLY_S = (120, 420)  # lane-phase positions for the early heatmap
INVADE_UNTIL_S = 90
GOLD_MINUTES = 30
GRID = 20  # heatmap cells per side
HALF = 0.5  # the halfway line between the bases, in base-to-base lengths
TWO_TEAMS = 2
SLAY = "player-completed-slay"
KILL = "player-killed-player"
# a turret falls as a team event, a player event or both (minions alone: the team event only)
TOWER_EVENTS = {"team-destroyed-tower", "player-destroyed-tower"}
FIRSTS = {
    "destroyTower": "first_tower",
    "slayRiftHerald": "first_herald",
    "slayVoidGrub": "first_grubs",
}


def _undo(rows: list[tuple], event: tuple, clock: int = 0) -> None:
    key = event[:clock] + event[clock + 1 :]
    for i in range(len(rows) - 1, -1, -1):
        candidate = rows[i]
        if candidate[:clock] + candidate[clock + 1 :] == key:
            del rows[i]
            return


def _record(rows: list[tuple], row: tuple, *, reversed_: bool, clock: int = 0) -> None:
    if reversed_:
        _undo(rows, row, clock)
    else:
        rows.append(row)


@dataclass
class GameState:
    game: str
    state: Json = field(default_factory=dict)
    clock: int = 0
    draft_events: list[tuple[str, str | None, str | None]] = field(default_factory=list)
    positions: dict[str, dict[int, Point]] = field(default_factory=lambda: defaultdict(dict))
    worth: dict[str, list[Worth]] = field(default_factory=lambda: defaultdict(list))
    farm: dict[str, list[Farm]] = field(default_factory=lambda: defaultdict(list))
    levels: dict[str, dict[int, int]] = field(default_factory=lambda: defaultdict(dict))
    dragons: list[tuple[str, int, str | None, str | None]] = field(default_factory=list)
    items: dict[str, str] = field(default_factory=dict)  # item id -> name, from named events
    xp: dict[str, list[Worth]] = field(default_factory=lambda: defaultdict(list))
    late: dict[str, dict[int, Point]] = field(default_factory=lambda: defaultdict(dict))
    bought: list[timeline.Trade] = field(default_factory=list)
    sold: list[timeline.Trade] = field(default_factory=list)
    lost: list[timeline.Loss] = field(default_factory=list)
    # player and item -> clock of the first full state that shows it
    shown: dict[tuple[str, str], int] = field(default_factory=dict)
    inventory: dict[str, set[str]] = field(default_factory=dict)  # player -> last full state's
    presses: list[tuple[int, str, str]] = field(default_factory=list)  # R: clock, team, player
    # clock, structure, taker team, taker
    fallen: list[tuple[int, str, str, str | None]] = field(default_factory=list)
    returned: list[tuple[int, str]] = field(default_factory=list)  # clock, structure
    # clock, killer team, killer, victim team, victim, victim's spot, assisting players
    kill_spots: list[tuple[int, str, str, str, str, Point, list[str]]] = field(default_factory=list)
    plates: list[timeline.Plate] = field(default_factory=list)
    plate_players: list[timeline.PlateTake] = field(default_factory=list)
    takes: list[timeline.MonsterTake] = field(default_factory=list)
    tower_player: dict[str, str] = field(default_factory=dict)  # turret -> the player who took it
    kill_events: list[timeline.KillEvent] = field(default_factory=list)
    towers: list[tuple[int, str, str]] = field(default_factory=list)  # clock, taker team, turret
    start: dict[str, Point] = field(default_factory=dict)  # player -> x, y at start
    kills: list[tuple[int, str]] = field(default_factory=list)  # clock, killer's team
    monsters: list[Monster] = field(default_factory=list)  # clock, kind, team

    def absorb(self, state: Json, *, full: bool) -> None:
        clock = (state.get("clock") or {}).get("currentSeconds")
        if clock is not None:
            self.clock = int(clock)
        merge_into(self.state, state)
        players = {
            player["id"]: player
            for team in self.state.get("teams") or []
            for player in team.get("players") or []
            if player.get("id") is not None
        }
        for team in state.get("teams") or []:
            for player in team.get("players") or []:
                self._sample(players.get(player.get("id"), player), full=full)
                if full and player.get("id") is not None:
                    self._inventory(player)

    def _inventory(self, player: Json) -> None:
        items = (player.get("inventory") or {}).get("items") or []
        self.items |= {i["id"]: i["name"] for i in items if i.get("name")}
        names = {i["name"] for i in items if i.get("name")}
        self.inventory[player["id"]] = names
        for name in names:
            self.shown.setdefault((player["id"], name), self.clock)

    def apply(self, event: Event) -> None:
        etype: str = event.get("type", "")
        action = event.get("action")
        reversed_ = (action or "").startswith("!") if action is not None else "-!" in etype
        etype = etype.replace("-!", "-", 1)
        actor = event.get("actor") or {}
        if etype in DRAFT_EVENTS:
            self._draft_event(etype, event, reversed_=reversed_)
        elif etype.endswith("-item"):
            self._item(etype, event, reversed_=reversed_)
        elif etype == "player-completed-increaseLevel" and not reversed_:
            level = (
                int(((event.get("target") or {}).get("state") or {}).get("completionCount", 0)) + 1
            )
            self.levels[actor.get("id", "")].setdefault(level, self.clock)
        if etype == KILL or etype.startswith(SLAY):
            self._action(etype, actor, reversed_=reversed_)
        if etype == KILL or etype in TOWER_EVENTS:
            self._spot(etype, event, reversed_=reversed_)
        ability = ((event.get("target") or {}).get("state") or {}).get("name") or ""
        if etype == ABILITY and ability.endswith(ULTIMATE):
            press = (
                self.clock,
                str((actor.get("state") or {}).get("teamId", "")),
                str(actor.get("id", "")),
            )
            _record(self.presses, press, reversed_=reversed_)
        if etype in INHIBITOR_FALLS or etype == INHIBITOR_BACK:
            self._inhibitor(etype, event, reversed_=reversed_)
        if PLATE in etype:
            self._plate(etype, actor, reversed_=reversed_)

    def _inhibitor(self, etype: str, event: Event, *, reversed_: bool) -> None:
        structure = str((event.get("target") or {}).get("id", ""))
        if etype == INHIBITOR_BACK:
            _record(self.returned, (self.clock, structure), reversed_=reversed_)
            return
        actor = event.get("actor") or {}
        by_player = actor.get("type") == "player"
        team = (actor.get("state") or {}).get("teamId", "") if by_player else actor.get("id", "")
        fall = (self.clock, structure, str(team), str(actor.get("id", "")) if by_player else None)
        _record(self.fallen, fall, reversed_=reversed_)

    def _plate(self, etype: str, actor: Json, *, reversed_: bool) -> None:
        lane = etype.split(PLATE, 1)[1].lower()
        if etype.startswith("team"):
            plate = (self.clock, str(actor.get("id", "")), lane)
            if reversed_:
                _undo(self.plates, plate)
            else:
                self.plates.append(plate)
            return
        team = str((actor.get("state") or {}).get("teamId", ""))
        credit = (self.clock, team, lane, str(actor.get("id", "")))
        if reversed_:
            _undo(self.plate_players, credit)
        else:
            self.plate_players.append(credit)

    def _draft_event(self, etype: str, raw: Json, *, reversed_: bool) -> None:
        action = (
            DRAFT_EVENTS[etype],
            (raw.get("actor") or {}).get("id"),
            ((raw.get("target") or {}).get("state") or {}).get("name"),
        )
        if not reversed_:
            self.draft_events.append(action)
        elif action in self.draft_events:
            index = len(self.draft_events) - 1 - self.draft_events[::-1].index(action)
            del self.draft_events[index]

    def _action(self, etype: str, actor: Json, *, reversed_: bool) -> None:
        team = str((actor.get("state") or {}).get("teamId", ""))
        if etype == KILL:
            kill = (self.clock, team)
            if not reversed_:
                self.kills.append(kill)
            else:
                _undo(self.kills, kill)
            return
        if etype == ELDER or etype.endswith(DRAGON_SUFFIX):
            key = (etype, self.clock, actor.get("id"), team or None)
            if not reversed_:
                self.dragons.append(key)
            else:
                _undo(self.dragons, key, clock=1)
        kind = etype.removeprefix(SLAY)
        monster = (self.clock, kind, team)
        taken = (self.clock, kind, team, str(actor.get("id", "")))
        if not reversed_:
            self.monsters.append(monster)
            self.takes.append(taken)
        else:
            _undo(self.monsters, monster)
            _undo(self.takes, taken)

    def _spot(self, etype: str, raw: Json, *, reversed_: bool) -> None:
        actor, target = raw.get("actor") or {}, raw.get("target") or {}
        if etype in TOWER_EVENTS:
            team = actor.get("id") if actor.get("type") == "team" else None
            team = team or (actor.get("state") or {}).get("teamId", "")
            tower = (self.clock, str(team), str(target.get("id", "")))
            if reversed_:
                _undo(self.towers, tower)
            else:
                self.towers.append(tower)
            if actor.get("type") == "player":
                if reversed_:
                    self.tower_player.pop(tower[2], None)
                else:
                    self.tower_player[tower[2]] = str(actor.get("id", ""))
            return
        victim = target.get("state") or {}
        pos = (victim.get("game") or {}).get("position")
        delta = (actor.get("stateDelta") or {}).get("game") or {}
        helpers = [
            str(a.get("playerId", "")) for a in delta.get("killAssistsReceivedFromPlayer") or []
        ]
        mover = ((actor.get("state") or {}).get("game") or {}).get("position")
        event = (
            self.clock,
            str((actor.get("state") or {}).get("teamId", "")),
            str(actor.get("id", "")),
            str(victim.get("teamId", "")),
            str(target.get("id", "")),
            None if not mover else (float(mover["x"]), float(mover["y"])),
            None if not pos else (float(pos["x"]), float(pos["y"])),
            helpers,
        )
        if reversed_:
            _undo(self.kill_events, event)
        else:
            self.kill_events.append(event)
        if pos:
            spot = (
                self.clock,
                str((actor.get("state") or {}).get("teamId", "")),
                str(actor.get("id", "")),
                str(victim.get("teamId", "")),
                str(target.get("id", "")),
                (float(pos["x"]), float(pos["y"])),
                helpers,
            )
            if reversed_:
                _undo(self.kill_spots, spot)
            else:
                self.kill_spots.append(spot)

    def _item(self, etype: str, raw: Json, *, reversed_: bool) -> None:
        target = raw.get("target") or {}
        name = (target.get("state") or {}).get("name")
        if target.get("id") and name:
            if reversed_:
                if self.items.get(target["id"]) == name:
                    self.items.pop(target["id"])
            else:
                self.items[target["id"]] = name
        if etype in {PURCHASE, SALE} and target.get("id"):
            team = str(((raw.get("actor") or {}).get("state") or {}).get("teamId", ""))
            trade = (
                str(target["id"]),
                team,
                self.clock,
                str((raw.get("actor") or {}).get("id", "")),
            )
            rows = self.bought if etype == PURCHASE else self.sold
            _record(rows, trade, reversed_=reversed_, clock=2)
        if etype == "player-lost-item" and target.get("id"):
            actor = (raw.get("actor") or {}).get("state") or {}
            pos = (actor.get("game") or {}).get("position")
            spot = None if not pos else (float(pos["x"]), float(pos["y"]))
            pid = str((raw.get("actor") or {}).get("id", ""))
            item = (target["id"], str(actor.get("teamId", "")), spot, self.clock, pid)
            if reversed_:
                _undo(self.lost, item, clock=3)
            else:
                self.lost.append(item)

    def _sample(self, player: Json, *, full: bool) -> None:
        pid, t = player.get("id"), self.clock
        if pid is None:
            return
        position = player.get("position")
        if position and t <= START_S and pid not in self.start:
            self.start[pid] = (float(position["x"]), float(position["y"]))
        if position and t <= metrics.POSITIONS_UNTIL_S:
            self.positions[pid][t] = (float(position["x"]), float(position["y"]))
        if position and t >= metrics.LATE_FROM_S:
            self.late[pid].setdefault(
                t // metrics.LATE_STEP_S, (float(position["x"]), float(position["y"]))
            )
        worth = player.get("netWorth")
        if worth is not None:
            self.worth[pid].append((t, float(worth)))
        xp = player.get("experiencePoints")
        if xp is not None and t <= metrics.XP_UNTIL_S:
            self.xp[pid].append((t, float(xp)))
        if full and "unitKills" in player:
            units = {u.get("unitName"): int(u.get("count", 0)) for u in player["unitKills"]}
            self.farm[pid].append((t, units.get("minion", 0), units.get("neutralMinion", 0)))

    def result(self) -> GameRows:
        teams_state = self.state.get("teams") or []
        positions = {
            pid: sorted((t, x, y) for t, (x, y) in samples.items())
            for pid, samples in self.positions.items()
        }
        players = [
            self._player(team.get("id", ""), p, positions.get(p.get("id", ""), []))
            for team in teams_state
            for p in team.get("players") or []
            if p.get("id")
        ]
        frames = {t.get("id", ""): self._frame(teams_state, t) for t in teams_state}
        ward_ids = {i for i, name in self.items.items() if name == CONTROL_WARD}
        return GameRows(
            kills=timeline.kills(self.kill_events, frames),
            takes=timeline.takes(
                self.takes, self.towers, self.tower_player, self.plates, self.plate_players
            ),
            wards=timeline.wards(self.lost, self.bought, ward_ids, frames),
            level_ups=timeline.level_ups(self.levels),
            trades=timeline.trades(self.bought, self.sold, self.items),
            held=timeline.held(
                self.shown,
                self.inventory,
                [
                    *((pid, item, t) for item, _, t, pid in [*self.bought, *self.sold]),
                    *((pid, item, t) for item, _, _, t, pid in self.lost),
                ],
                self.items,
            ),
            ultimates=timeline.ultimates(self.presses, {p.player: p.champion for p in players}),
            inhibitors=timeline.inhibitors(self.fallen, self.returned),
            game=self.game,
            duration_s=(self.state.get("clock") or {}).get("currentSeconds"),
            draft=self._draft(),
            draft_check=self._draft_check(),
            players=players,
            teams=self._teams(teams_state, positions),
            positions=positions,
        )

    # draftActions win; event order is only a fallback, so the two are compared here.
    def _draft_check(self) -> str:
        actions = [
            (
                a.get("type"),
                (a.get("drafter") or {}).get("id"),
                (a.get("draftable") or {}).get("name"),
            )
            for a in sorted(
                self.state.get("draftActions") or [], key=lambda a: int(a.get("sequenceNumber", 0))
            )
        ]
        actions = [a for a in actions if a[2] is not None]
        events = [e for e in self.draft_events if e[2] is not None]
        if actions and events:
            return "agree" if actions == events else "differ"
        return "actions_only" if actions else "events_only" if events else "none"

    def _draft(self) -> list[DraftStep]:
        actions = sorted(
            (
                int(a.get("sequenceNumber", i + 1)),
                a.get("type"),
                (a.get("drafter") or {}).get("id"),
                (a.get("draftable") or {}).get("name"),
            )
            for i, a in enumerate(self.state.get("draftActions") or [])
        )
        steps = (
            [(kind, team, champion) for _, kind, team, champion in actions]
            if actions
            else list(self.draft_events)
        )
        return [DraftStep(i, k, t, c) for i, (k, t, c) in enumerate(align(steps), 1)]

    def _teams(self, teams_state: list[Json], positions: dict[str, list[Sample]]) -> list[TeamFeed]:
        dragons = sorted(self.dragons, key=lambda d: d[1])
        first_dragon = dragons[0][3] if dragons else None
        out = []
        for team in teams_state:
            tid = team.get("id", "")
            firsts = {
                FIRSTS[o["type"]]: bool(o.get("completedFirst"))
                for o in team.get("objectives") or []
                if o.get("type") in FIRSTS
            }
            placed, enemy = self._control_wards(teams_state, team)
            late = self._late(team)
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
                    control_wards=placed,
                    control_wards_enemy=enemy,
                    wards_bought=self._wards_bought(tid),
                    late_grouped=late[0],
                    late_snapshots=late[1],
                    **metrics.tempo(self.kills, self.monsters, tid),
                    **self._maps(teams_state, team, positions),
                    gold_lead=self._gold_lead(teams_state, tid),
                    objectives=metrics.objectives(self.monsters, tid),
                    towers=metrics.towers(self.towers, tid),
                    plates=[f"{lane}:{t}" for t, team, lane in sorted(self.plates) if team == tid],
                )
            )
        return out

    def _player(self, tid: str, p: Json, samples: list[Sample]) -> PlayerFeed:
        pid = p["id"]
        units = {u.get("unitName"): int(u.get("count", 0)) for u in p.get("unitKills") or []}
        levels = self.levels.get(pid, {})
        start, end = levels.get(2), levels.get(7)
        farm = self.farm.get(pid, [])
        if start is not None and farm:
            stop = end if end is not None else farm[-1][0]
            minions = metrics.interpolate(farm, stop, 1) - metrics.interpolate(farm, start, 1)
            neutral = metrics.interpolate(farm, stop, 2) - metrics.interpolate(farm, start, 2)
        else:
            stop, minions, neutral = start, 0.0, 0.0
        worth = self.worth.get(pid, [])
        creeps = metrics.farm_total(farm)
        experience = self.xp.get(pid, [])
        damage = p.get("damagePercentage")
        return PlayerFeed(
            checkpoints=timeline.checkpoints(
                (self.state.get("clock") or {}).get("currentSeconds"), worth, experience, creeps
            ),
            cs_at_10=metrics.line_at(creeps, 600),
            cs_at_15=metrics.line_at(creeps, 900),
            cs_at_20=metrics.line_at(creeps, 1200),
            xp_at_10=metrics.line_at(experience, 600),
            xp_at_15=metrics.line_at(experience, 900),
            xp_at_20=metrics.line_at(experience, 1200),
            gold_20=metrics.gold_at(worth, 1200, 1140),
            damage_share=None if damage is None else float(damage) / 100,
            player=pid,
            team=tid,
            champion=(p.get("character") or {}).get("name"),
            net_worth=p.get("netWorth"),
            gold_15=metrics.gold_at(worth),
            gold_10=metrics.gold_at(worth, GOLD_10_S, GOLD_10_STALE_S),
            vision_score=p.get("visionScore"),
            wards_cleared=units.get("ward", 0),
            cs_15=metrics.cs_15(farm),
            minions_early=minions,
            neutral_early=neutral,
            centre_share=metrics.centre_share(samples, start, stop),
            jungle_top=metrics.jungle_start(samples),
        )

    def _start(self, team: Json | None) -> Point | None:
        pts = [
            self.start[p["id"]]
            for p in (team or {}).get("players") or []
            if p.get("id") in self.start
        ]
        if not pts:
            return None
        return sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)

    # Feeds have different map bounds, so measure the halfway line along x + y.
    def _control_wards(self, teams_state: list[Json], team: Json) -> tuple[int, int]:
        tid = team.get("id", "")
        ward_ids = {i for i, name in self.items.items() if name == CONTROL_WARD}
        spots = [
            None if s is None else s[0] + s[1]
            for item, who, s, _, _ in self.lost
            if item in ward_ids and who == tid
        ]

        def start(t: Json) -> float | None:
            values = [
                sum(self.start[p["id"]])
                for p in t.get("players") or []
                if p.get("id") in self.start
            ]
            return sum(values) / len(values) if values else None

        other = next((t for t in teams_state if t.get("id") != tid), None)
        mine, theirs = start(team), start(other) if other else None
        if mine is None or theirs is None:
            return len(spots), 0
        mid = (mine + theirs) / 2
        enemy = sum(1 for s in spots if s is not None and (s > mid) == (theirs > mine))
        return len(spots), enemy

    def _wards_bought(self, tid: str) -> int:
        ward_ids = {i for i, name in self.items.items() if name == CONTROL_WARD}
        return sum(1 for item, team, _, _ in self.bought if item in ward_ids and team == tid)

    def _late(self, team: Json) -> tuple[int, int]:
        base = self._start(team)
        ids = [p["id"] for p in team.get("players") or [] if p.get("id")]
        if base is None:
            return 0, 0
        steps = sorted({k for pid in ids for k in self.late.get(pid, {})})
        snapshots = [[self.late[p][k] for p in ids if k in self.late.get(p, {})] for k in steps]
        return metrics.late_style(snapshots, base)

    def _frame(self, teams_state: list[Json], team: Json) -> Frame | None:
        other = next((t for t in teams_state if t.get("id") != team.get("id")), None)
        mine, theirs = self._start(team), self._start(other)
        if mine is None or theirs is None:
            return None
        return metrics.frame(mine, theirs)

    def _maps(
        self, teams_state: list[Json], team: Json, positions: dict[str, list[Sample]]
    ) -> dict[str, Any]:
        frame = self._frame(teams_state, team)
        if frame is None:
            return {}
        tid = team.get("id", "")
        ward_ids = {i for i, name in self.items.items() if name == CONTROL_WARD}
        wards = [0] * GRID * GRID
        ward_spots, kill_spots, death_spots = [], [], []
        for item, who, spot, clock, pid in self.lost:
            if item in ward_ids and who == tid and spot is not None:
                seen = metrics.view(frame, *spot)
                wards[metrics.cell(*seen, GRID)] += 1
                ward_spots.append(Spot(clock, *seen, pid))
        for clock, killer_team, killer, victim_team, victim, spot, helpers in self.kill_spots:
            if killer_team == tid:
                kill_spots.append(Spot(clock, *metrics.view(frame, *spot), killer, helpers))
            if victim_team == tid:
                death_spots.append(Spot(clock, *metrics.view(frame, *spot), victim))
        early = [0] * GRID * GRID
        invade = False
        lanes: list[Lane] = []
        for p in team.get("players") or []:
            samples = positions.get(p.get("id", ""), [])
            lanes.append(metrics.laner_lane(frame, samples))
            for x, y in metrics.forward_fill(samples, *EARLY_S):
                early[metrics.cell(*metrics.view(frame, x, y), GRID)] += 1
            invade = invade or any(
                START_S < t <= INVADE_UNTIL_S and metrics.depth(frame, x, y) > HALF
                for t, x, y in samples
            )
        return {
            "ward_grid": wards,
            "early_grid": early,
            "invade": invade,
            "setup": metrics.setup(lanes),
            "ward_spots": ward_spots,
            "kill_spots": kill_spots,
            "death_spots": death_spots,
        }

    def _gold_lead(self, teams_state: list[Json], tid: str) -> list[float]:
        sides: dict[str, list[str]] = {
            t.get("id", ""): [p["id"] for p in t.get("players") or [] if p.get("id")]
            for t in teams_state
        }
        if tid not in sides or len(sides) != TWO_TEAMS:
            return []
        mine = [self.worth.get(p, []) for p in sides[tid]]
        theirs = [self.worth.get(p, []) for t, ps in sides.items() if t != tid for p in ps]
        return metrics.gold_lead(mine, theirs, min(GOLD_MINUTES, self.clock // 60))


# A series feed holds games sequentially; actions belong to the game whose state it last carried.
def parse_feed(path: Path) -> list[GameRows]:
    games: dict[str, GameState] = {}
    current: GameState | None = None
    rolled_back: set[str] = set()
    for event in read_events(path):
        if event.get("type") == "series-!started-game":
            rolled_back.add(str((event.get("target") or {}).get("id")))
        full = bool(event.get("includesFullState"))
        for state in (event.get("seriesState") or {}).get("games") or []:
            gid = state.get("id")
            if gid is None:
                continue
            current = games.setdefault(gid, GameState(gid))
            current.absorb(state, full=full)
        if current is not None:
            current.apply(event)
    return [g.result() for gid, g in games.items() if gid not in rolled_back]
