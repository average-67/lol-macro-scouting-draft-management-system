# Settings were chosen on 2025 H2 and scored walk-forward on 2026 games, except SHOWN and the
# presence weight, chosen on 2026 games (presence added 2.8 points of 2026 picks in the 5 shown,
# doc 24): docs/evaluation.md says so. The phase-2 threat boost is from 20-T T1a.

from collections import Counter, defaultdict
from dataclasses import dataclass, field
from enum import StrEnum
from typing import TYPE_CHECKING

from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import Share
from lol_draft.schemas.drafter import Option, RoleCount, Why
from lol_draft.schemas.enums import Role, WhyCode

if TYPE_CHECKING:
    from lol_draft.services.draft.counts import DraftCounts
    from lol_draft.services.draft.situation import Seat, Situation

TEAM_PRIOR = 3
ANSWER_PRIOR = 5
PAIR_WEIGHT = 0.5
HABIT_WEIGHT = 0.5
LEAGUE_BAN_WEIGHT = 0.5
SERIES_BAN_WEIGHT = 0.2
AGAINST_WEIGHT = 1.0  # phase 1 only: the same terms cost phase-2 bans 6.3 points
VERSUS_WEIGHT = 0.5
RECENT_WEIGHT = 0.5
FACES_OWN_PICK = 1.3
PHASE_TWO = 2
FLEX_SHARE = 0.1
PRESENCE_SHOWN = 0.2  # a pick's ban rate is named as a reason from here
SURE_SHARE = 0.74  # top fifth of 2025 H2 pick lists by top-5 share of the score
OPEN_SHARE = 0.60  # bottom fifth
SHOWN = 5  # 2026 test: a 6th name adds under 5 points of hits in every list


# a pick list's concentration, only scored by `lol-draft evaluate`; never served
class Sureness(StrEnum):
    sure = "sure"
    open = "open"


type Scored = list[tuple[float, Option]]


class Drafter:
    def __init__(self, counts: DraftCounts) -> None:
        self.c = counts

    def options(self, s: Situation, *, shown: int = SHOWN) -> list[Option]:
        if s.kind == "ban":
            return self.bans(s, shown)
        lists, _ = self.pick_lists(s, shown)
        return [o for role in self.role_order(s, list(lists)) for o in lists[role]]

    @staticmethod
    def open_roles(s: Situation, team: str) -> list[str]:
        filled = {r for _, r in s.picked.get(team, [])}
        return [r for r in ROLES if r not in filled]

    def pick_lists(
        self, s: Situation, shown: int = SHOWN
    ) -> tuple[dict[str, list[Option]], dict[str, float]]:
        scored, shares = self._picks(s, shown)
        return {role: [o for _, o in rows] for role, rows in scored.items()}, shares

    # the best `shown` over all open roles, each champion once (at its best score)
    def first_picks(self, s: Situation, shown: int = SHOWN) -> list[Option]:
        scored, _ = self._picks(s, shown)
        picks = sorted(
            (x for rows in scored.values() for x in rows), key=lambda x: (-x[0], x[1].champion)
        )
        best = {o.champion: o for _, o in reversed(picks)}
        return [best[c] for c in dict.fromkeys(o.champion for _, o in picks)][:shown]

    # returned, not kept: one Drafter serves concurrent requests
    def _picks(self, s: Situation, shown: int) -> tuple[dict[str, Scored], dict[str, float]]:
        team = self._team_rates(s)
        out = {}
        shares: dict[str, float] = {}
        for role in self.open_roles(s, s.team):
            seat = s.lineups.get(s.team, {}).get(role)
            score = self.c.player_rates(seat.player if seat else None, role, s.gone)
            enemy = next((c for c, r in s.picked.get(s.opponent, []) if r == role), None)
            answers = self.c.answers(role, enemy) if enemy else Counter()
            told = sum(answers.values())
            for champion, k in answers.items():
                if champion not in s.gone:
                    score[champion] = score.get(champion, 0.0) + k / (told + ANSWER_PRIOR)
            for (champion, r), (rate, _) in team.items():
                if r == role:
                    score[champion] = score.get(champion, 0.0) + rate
            paired = self._pairs(s, role)
            for champion, (_, k, n) in paired.items():
                score[champion] = score.get(champion, 0.0) + PAIR_WEIGHT * k / (n + ANSWER_PRIOR)
            top = sorted(score, key=lambda c: (-score[c], c))[:shown]
            shares[role] = sum(score[c] for c in top) / (sum(score.values()) or 1.0)
            lane = _Lane(role, seat, enemy, answers, told, paired)
            out[role] = [
                (
                    round(score[c], 4),
                    _option(c, Role(role), self._pick_why(s, lane, c, team), self.roles(c, s)),
                )
                for c in top
            ]
        return out, shares

    def _pick_why(
        self,
        s: Situation,
        lane: _Lane,
        champion: str,
        team: dict[tuple[str, str | None], tuple[float, Share]],
    ) -> list[Why]:
        why = []
        role = lane.role
        if lane.seat and (played := self.c.shown_games(lane.seat.player, champion)).count:
            why.append(Why(code=WhyCode.player_plays, subject=lane.seat.name, rate=played))
        if lane.answers[champion]:
            rate = Share(count=lane.answers[champion], total=lane.told)
            why.append(Why(code=WhyCode.enemy_answers, subject=lane.enemy, rate=rate))
        if champion in lane.paired:
            mate, k, n = lane.paired[champion]
            rate = Share(count=k, total=n)
            why.append(Why(code=WhyCode.pair_with, subject=mate, rate=rate))
        if (champion, role) in team:
            rate = team[(champion, role)][1]
            why.append(Why(code=WhyCode.team_picks_phase, phase=s.phase, rate=rate))
        if (p := self.c.presence().get(role, {}).get(champion, 0.0)) >= PRESENCE_SHOWN:
            n = self.c.games()
            rate = Share(count=round(p * n), total=n)
            why.append(Why(code=WhyCode.league_bans_phase, rate=rate))
        if not why:
            n = self.c.games()
            rate = Share(count=self.c.role_meta().get(role, Counter())[champion], total=n)
            why.append(Why(code=WhyCode.league_picks_role, rate=rate))
        return why

    # picks: the roles the team has not filled yet; bans: every role
    def roles(self, champion: str, s: Situation | None = None) -> tuple[list[RoleCount], bool]:
        meta = self.c.role_meta()
        total = sum(meta[r][champion] for r in meta)
        found = sorted(
            ((meta[r][champion], r) for r in ROLES if r in meta and meta[r][champion]),
            key=lambda x: (-x[0], ROLES.index(x[1])),
        )
        flex = sum(k / total > FLEX_SHARE for k, _ in found) > 1
        open_ = None if s is None or s.kind == "ban" else self.open_roles(s, s.team)
        rows = [RoleCount(role=Role(r), count=k, total=total) for k, r in found]
        return [x for x in rows if open_ is None or x.role in open_], flex

    # k/n is this champion's share of picks in the role beside that teammate.
    def _pairs(self, s: Situation, role: str) -> dict[str, tuple[str, int, int]]:
        out: dict[str, tuple[str, int, int]] = {}
        for mate, _ in s.picked.get(s.team, []):
            pairs = self.c.pairs(mate)
            n = sum(k for (_, r), k in pairs.items() if r == role)
            for (champion, r), k in pairs.items():
                if r != role or champion in s.gone:
                    continue
                _, bk, bn = out.get(champion, ("", 0, 1))
                if k / n > bk / bn:
                    out[champion] = (mate, k, n)
        return out

    def _team_rates(self, s: Situation) -> dict[tuple[str, str | None], tuple[float, Share]]:
        counts, n = self.c.team_picks_in(s.team, s.phase)
        open_roles = set(self.open_roles(s, s.team))
        return {
            key: (k / (n + TEAM_PRIOR), Share(count=k, total=n))
            for key, k in counts.items()
            if key[0] not in s.gone and key[1] in open_roles
        }

    def bans(self, s: Situation, shown: int = SHOWN) -> list[Option]:
        tally = _Tally()
        self._threat(s, tally)
        habit, n = self.c.team_bans_in(s.team, s.phase)
        for champion, k in habit.items():
            rate = Share(count=k, total=n)
            why = Why(code=WhyCode.team_bans_phase, phase=s.phase, rate=rate)
            tally.add(champion, HABIT_WEIGHT * k / (n + TEAM_PRIOR), why)
        if s.phase == 1:
            for champion in s.series_bans.get(s.team, frozenset()):
                tally.add(
                    champion, SERIES_BAN_WEIGHT, Why(code=WhyCode.team_banned_series, phase=1)
                )
            self._phase_one_bans(s, tally)
        league = self.c.league_bans(s.phase)
        games_seen = self.c.games()
        for champion, k in league.items():
            tally.add(champion, LEAGUE_BAN_WEIGHT * k / max(1, games_seen))
        out = []
        for c in tally.top(shown, s.gone):
            rate = Share(count=league[c], total=games_seen)
            why = [*tally.why[c], Why(code=WhyCode.league_priority, phase=s.phase, rate=rate)]
            role = tally.role.get(c)
            out.append(_option(c, Role(role) if role else None, why, self.roles(c, s)))
        return out

    # held out 2026: 1693 of 2658 phase-1 bans in the top 5, docs/evaluation.md
    def _phase_one_bans(self, s: Situation, tally: _Tally) -> None:
        shot, n = self.c.bans_against(s.opponent, 1)
        for champion, k in shot.items():
            why = Why(code=WhyCode.banned_against_us, phase=1, rate=Share(count=k, total=n))
            tally.add(champion, AGAINST_WEIGHT * k / n, why)
        met, n = self.c.versus_bans(s.team, s.opponent, 1)
        for champion, k in met.items():
            why = Why(code=WhyCode.team_banned_versus, phase=1, rate=Share(count=k, total=n))
            tally.add(champion, VERSUS_WEIGHT * k / n, why)
        for champion, share in self.c.recent_bans(s.team, 1).items():
            tally.add(champion, RECENT_WEIGHT * share)

    def _threat(self, s: Situation, tally: _Tally) -> None:
        mine_filled = {r for _, r in s.picked.get(s.team, [])}
        phase_two = s.phase == PHASE_TWO
        for role in self.open_roles(s, s.opponent):
            seat = s.lineups.get(s.opponent, {}).get(role)
            if seat is None:
                continue
            boost = FACES_OWN_PICK if phase_two and role in mine_filled else 1.0
            for champion, rate in self.c.player_rates(seat.player, role, s.gone).items():
                played = self.c.shown_games(seat.player, champion)
                why = Why(
                    code=WhyCode.in_player_pool, subject=seat.name, phase=s.phase, rate=played
                )
                tally.add(champion, boost * rate, why if played.count else None)
                tally.claim(champion, role, rate)

    def role_order(self, s: Situation, open_roles: list[str]) -> list[str]:
        slots = self.c.slots_at(s.team, s.seq)
        return sorted(open_roles, key=lambda r: (-slots[r], ROLES.index(r)))


@dataclass(frozen=True, slots=True)
class _Lane:
    role: str
    seat: Seat | None
    enemy: str | None
    answers: Counter[str]
    told: int
    paired: dict[str, tuple[str, int, int]]


@dataclass(slots=True)
class _Tally:
    total: dict[str, float] = field(default_factory=lambda: defaultdict(float))
    why: dict[str, list[Why]] = field(default_factory=lambda: defaultdict(list))
    role: dict[str, str] = field(default_factory=dict)
    best: dict[str, float] = field(default_factory=dict)

    def add(self, champion: str, value: float, why: Why | None = None) -> None:
        self.total[champion] += value
        if why:
            self.why[champion].append(why)

    def claim(self, champion: str, role: str, rate: float) -> None:
        if rate > self.best.get(champion, 0.0):
            self.best[champion], self.role[champion] = rate, role

    def top(self, shown: int, gone: frozenset[str]) -> list[str]:
        left = [c for c in self.total if c not in gone]
        return sorted(left, key=lambda c: (-self.total[c], c))[:shown]


# the row's x of n: the first reason that carries a count
def _option(
    champion: str, role: Role | None, why: list[Why], roles: tuple[list[RoleCount], bool]
) -> Option:
    head = next((w.rate for w in why if w.rate), Share(count=0, total=0))
    return Option(
        champion=champion,
        role=role,
        why=why,
        count=head.count,
        total=head.total,
        roles=roles[0],
        flex=roles[1],
    )


def sureness(share: float) -> Sureness | None:
    if share >= SURE_SHARE:
        return Sureness.sure
    return Sureness.open if share < OPEN_SHARE else None
