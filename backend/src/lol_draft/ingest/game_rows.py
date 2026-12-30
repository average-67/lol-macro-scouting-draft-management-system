from typing import TYPE_CHECKING, Any

from lol_draft.ingest import metrics, timeline
from lol_draft.ingest.rows import DraftStep, GameRows, PlayerFeed, Spot, TeamFeed

if TYPE_CHECKING:
    from collections.abc import Callable

    from lol_draft.ingest.game import GameState
    from lol_draft.ingest.metrics import Frame, Lane, Point, Sample
    from lol_draft.ingest.stream import Json

GOLD_10_S, GOLD_10_STALE_S = 600, 540
START_S = 20  # first positions: the players stand at their fountain
EARLY_S = (120, 420)  # lane-phase positions for the early heatmap
INVADE_UNTIL_S = 90
GOLD_MINUTES = 30
GRID = 20  # heatmap cells per side
HALF = 0.5  # the halfway line between the bases, in base-to-base lengths
TWO_TEAMS = 2
FIRSTS = {
    "destroyTower": "first_tower",
    "slayRiftHerald": "first_herald",
    "slayVoidGrub": "first_grubs",
}


class GameRowsBuilder:
    def __init__(
        self,
        game: GameState,
        draft: Callable[[], list[DraftStep]],
        draft_check: Callable[[], str],
    ) -> None:
        self.game = game
        self.draft = draft
        self.draft_check = draft_check

    def build(self) -> GameRows:
        teams_state = self.game.state.get("teams") or []
        positions = {
            pid: sorted((t, x, y) for t, (x, y) in samples.items())
            for pid, samples in self.game.positions.items()
        }
        players = [
            self._player(team.get("id", ""), p, positions.get(p.get("id", ""), []))
            for team in teams_state
            for p in team.get("players") or []
            if p.get("id")
        ]
        frames = {t.get("id", ""): self._frame(teams_state, t) for t in teams_state}
        ward_ids = self.game.ward_ids
        return GameRows(
            kills=timeline.kills(self.game.kill_events, frames),
            takes=timeline.takes(
                self.game.takes,
                self.game.towers,
                self.game.tower_player,
                self.game.plates,
            ),
            wards=timeline.wards(self.game.lost, self.game.bought, ward_ids, frames),
            level_ups=timeline.level_ups(self.game.levels),
            trades=timeline.trades(self.game.bought, self.game.sold, self.game.items),
            held=timeline.held(
                self.game.shown,
                self.game.inventory,
                [
                    *((pid, item, t) for item, _, t, pid in [*self.game.bought, *self.game.sold]),
                    *((pid, item, t) for item, _, _, t, pid in self.game.lost),
                ],
                self.game.items,
            ),
            ultimates=timeline.ultimates(
                self.game.presses, {p.player: p.champion for p in players}
            ),
            inhibitors=timeline.inhibitors(self.game.fallen, self.game.returned),
            game=self.game.game,
            duration_s=(self.game.state.get("clock") or {}).get("currentSeconds"),
            draft=self.draft(),
            draft_check=self.draft_check(),
            players=players,
            teams=self._teams(teams_state, positions),
            positions=positions,
        )

    def _teams(self, teams_state: list[Json], positions: dict[str, list[Sample]]) -> list[TeamFeed]:
        dragons = sorted(self.game.dragons, key=lambda d: d[1])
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
                    **metrics.tempo(self.game.kills, self.game.monsters, tid),
                    **self._maps(teams_state, team, positions),
                    gold_lead=self._gold_lead(teams_state, tid),
                    objectives=metrics.objectives(self.game.monsters, tid),
                    towers=metrics.towers(self.game.towers, tid),
                    plates=[
                        f"{lane}:{t}"
                        for t, team, lane in sorted(p[:3] for p in self.game.plates)
                        if team == tid
                    ],
                )
            )
        return out

    def _player(self, tid: str, p: Json, samples: list[Sample]) -> PlayerFeed:
        pid = p["id"]
        units = {u.get("unitName"): int(u.get("count", 0)) for u in p.get("unitKills") or []}
        levels = self.game.levels.get(pid, {})
        start, end = levels.get(2), levels.get(7)
        farm = self.game.farm.get(pid, [])
        if start is not None and farm:
            stop = end if end is not None else farm[-1][0]
            minions = metrics.interpolate(farm, stop, 1) - metrics.interpolate(farm, start, 1)
            neutral = metrics.interpolate(farm, stop, 2) - metrics.interpolate(farm, start, 2)
        else:
            stop, minions, neutral = start, 0.0, 0.0
        worth = self.game.worth.get(pid, [])
        creeps = metrics.farm_total(farm)
        experience = self.game.xp.get(pid, [])
        damage = p.get("damagePercentage")
        return PlayerFeed(
            checkpoints=timeline.checkpoints(
                (self.game.state.get("clock") or {}).get("currentSeconds"),
                worth,
                experience,
                creeps,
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
            self.game.start[p["id"]]
            for p in (team or {}).get("players") or []
            if p.get("id") in self.game.start
        ]
        if not pts:
            return None
        return sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)

    # Feeds have different map bounds, so measure the halfway line along x + y.
    def _control_wards(self, teams_state: list[Json], team: Json) -> tuple[int, int]:
        tid = team.get("id", "")
        ward_ids = self.game.ward_ids
        spots = [
            None if s is None else s[0] + s[1]
            for item, who, s, _, _ in self.game.lost
            if item in ward_ids and who == tid
        ]

        other = next((t for t in teams_state if t.get("id") != tid), None)
        mine, theirs = self._start_sum(team), self._start_sum(other) if other else None
        if mine is None or theirs is None:
            return len(spots), 0
        mid = (mine + theirs) / 2
        enemy = sum(1 for s in spots if s is not None and (s > mid) == (theirs > mine))
        return len(spots), enemy

    def _start_sum(self, team: Json) -> float | None:
        values = [
            sum(self.game.start[p["id"]])
            for p in team.get("players") or []
            if p.get("id") in self.game.start
        ]
        return sum(values) / len(values) if values else None

    def _wards_bought(self, tid: str) -> int:
        ward_ids = self.game.ward_ids
        return sum(1 for item, team, _, _ in self.game.bought if item in ward_ids and team == tid)

    def _late(self, team: Json) -> tuple[int, int]:
        base = self._start(team)
        ids = [p["id"] for p in team.get("players") or [] if p.get("id")]
        if base is None:
            return 0, 0
        steps = sorted({k for pid in ids for k in self.game.late.get(pid, {})})
        snapshots = [
            [self.game.late[p][k] for p in ids if k in self.game.late.get(p, {})] for k in steps
        ]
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
        ward_ids = self.game.ward_ids
        wards = [0] * GRID * GRID
        ward_spots, kill_spots, death_spots = [], [], []
        for item, who, spot, clock, pid in self.game.lost:
            if item in ward_ids and who == tid and spot is not None:
                seen = metrics.view(frame, *spot)
                wards[metrics.cell(*seen, GRID)] += 1
                ward_spots.append(Spot(clock, *seen, pid))
        for clock, killer_team, killer, victim_team, victim, spot, helpers in self.game.kill_spots:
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
        mine = [self.game.worth.get(p, []) for p in sides[tid]]
        theirs = [self.game.worth.get(p, []) for t, ps in sides.items() if t != tid for p in ps]
        return metrics.gold_lead(mine, theirs, min(GOLD_MINUTES, self.game.clock // 60))
