# The weights are fitted on 2025 games (scripts/fit_draft_lists.py) and scored walk-forward on 2026
# games; only SHOWN was chosen on 2026 games: docs/evaluation.md says so.

import math
from collections import Counter
from dataclasses import dataclass
from enum import StrEnum
from typing import TYPE_CHECKING

from lol_draft.core.draft import FLEX_SHARE, ROLES
from lol_draft.core.draft_weights import WEIGHTS
from lol_draft.core.evidence import Share
from lol_draft.schemas.drafter import Option, RoleCount, Why
from lol_draft.schemas.enums import Role, WhyCode
from lol_draft.services.draft.inputs import Inputs

if TYPE_CHECKING:
    from lol_draft.services.draft.counts import DraftCounts
    from lol_draft.services.draft.inputs import Rows
    from lol_draft.services.draft.situation import Seat, Situation

SLOT_PRIOR = 1.0  # games added to each role before a step's role shares are read
PRESENCE_SHOWN = 0.2  # a pick's ban rate is named as a reason from here
# phase -> the chance of the five names below which a pick list is open, and from which it is sure:
# the bottom and the top fifth of the lists of the 2025 starter games
SURENESS = {1: (0.83, 0.93), 2: (0.71, 0.84)}
SHOWN = 5  # 2026 test: a 6th name adds under 5 points of hits in every list


# a pick list's concentration, only scored by `lol-draft evaluate`; never served
class Sureness(StrEnum):
    sure = "sure"
    open = "open"


type Scored = list[tuple[float, Option]]


class Drafter:
    def __init__(self, counts: DraftCounts) -> None:
        self.c = counts
        self.inputs = Inputs(counts)

    # (chance, champion) of every champion still open: a ban, or a pick for one role
    def ranked(self, s: Situation, role: str | None = None) -> list[tuple[float, str]]:
        rows = self.inputs.picks(s, role) if role else self.inputs.bans(s)
        return likeliest(rows, weights_of(s))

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

    # the best `shown` over all open roles, each champion once: how likely it is in the role times
    # how often the team fills the role at this step
    def first_picks(self, s: Situation, shown: int = SHOWN) -> list[Option]:
        scored, _ = self._picks(s, shown)
        slots = self.c.slots_at(s.team, s.seq)
        picks = sorted(
            ((p * (slots[role] + SLOT_PRIOR), o) for role, rows in scored.items() for p, o in rows),
            key=lambda x: (-x[0], x[1].champion),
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
            enemy = next((c for c, r in s.picked.get(s.opponent, []) if r == role), None)
            answers = self.c.answers(role, enemy) if enemy else Counter()
            top = self.ranked(s, role)[:shown]
            shares[role] = sum(p for p, _ in top)
            lane = _Lane(role, seat, enemy, answers, sum(answers.values()), self._pairs(s, role))
            out[role] = [
                (p, _option(c, Role(role), self._pick_why(s, lane, c, team), self.roles(c, s)))
                for p, c in top
            ]
        return out, shares

    def _pick_why(
        self,
        s: Situation,
        lane: _Lane,
        champion: str,
        team: dict[tuple[str, str | None], Share],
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
            rate = team[(champion, role)]
            why.append(Why(code=WhyCode.team_picks_phase, phase=s.phase, rate=rate))
        if (p := self.c.presence().get(role, {}).get(champion, 0.0)) >= PRESENCE_SHOWN:
            n = self.c.games()
            rate = Share(count=round(p * n), total=n)
            why.append(Why(code=WhyCode.league_bans_phase, rate=rate))
        if not why:
            n = self.c.games()
            rate = Share(count=self.c.role_meta().get(role, Counter())[champion], total=n)
            why.append(Why(code=WhyCode.league_picks_role, rate=rate))
        if len(why) == 1 and lane.seat:
            played = self.c.shown_games(lane.seat.player, champion)
            if played.total and not played.count:
                why.append(Why(code=WhyCode.player_plays, subject=lane.seat.name, rate=played))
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
        rows = [RoleCount(role=Role(r), rate=Share(count=k, total=total)) for k, r in found]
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

    def _team_rates(self, s: Situation) -> dict[tuple[str, str | None], Share]:
        counts, n = self.c.team_picks_in(s.team, s.phase)
        open_roles = set(self.open_roles(s, s.team))
        return {
            key: Share(count=k, total=n)
            for key, k in counts.items()
            if key[0] not in s.gone and key[1] in open_roles
        }

    def bans(self, s: Situation, shown: int = SHOWN) -> list[Option]:
        league, seen = self.c.league_bans(s.phase), self.c.games()
        out = []
        for _, c in self.ranked(s)[:shown]:
            role, why = self._ban_why(s, c)
            rate = Share(count=league[c], total=seen)
            why.append(Why(code=WhyCode.league_priority, phase=s.phase, rate=rate))
            out.append(_option(c, Role(role) if role else None, why, self.roles(c, s)))
        return out

    # the role of the opponent's player who has played it most, and what speaks for the ban
    def _ban_why(self, s: Situation, champion: str) -> tuple[str | None, list[Why]]:
        why, best = [], None
        for role in self.open_roles(s, s.opponent):
            seat = s.lineups.get(s.opponent, {}).get(role)
            if seat and (played := self.c.shown_games(seat.player, champion)).count:
                why.append(
                    Why(code=WhyCode.in_player_pool, subject=seat.name, phase=s.phase, rate=played)
                )
                best = max(best or (0, ""), (played.count, role), key=lambda x: x[0])
        counted = [(WhyCode.team_bans_phase, *self.c.team_bans_in(s.team, s.phase))]
        if s.phase == 1:
            if champion in s.series_bans.get(s.team, frozenset()):
                why.append(Why(code=WhyCode.team_banned_series, phase=1))
            counted += [
                (WhyCode.banned_against_us, *self.c.bans_against(s.opponent, 1)),
                (WhyCode.team_banned_versus, *self.c.versus_bans(s.team, s.opponent, 1)),
            ]
        why += [
            Why(code=code, phase=s.phase, rate=Share(count=found[champion], total=n))
            for code, found, n in counted
            if found[champion]
        ]
        return best[1] if best else None, why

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


def weights_of(s: Situation) -> tuple[float, ...]:
    group = f"{s.kind}{s.phase}"
    return WEIGHTS.get(f"{group}_{s.seq}") or WEIGHTS[group]


# (chance, champion), the likeliest first: a softmax over the champions still open
def likeliest(rows: Rows, weights: tuple[float, ...]) -> list[tuple[float, str]]:
    scores = {c: math.sumprod(x, weights) for c, x in rows.items()}
    top = max(scores.values(), default=0.0)
    raised = {c: math.exp(v - top) for c, v in scores.items()}
    whole = sum(raised.values())
    return sorted(((v / whole, c) for c, v in raised.items()), key=lambda x: (-x[0], x[1]))


# the row's x of n: the first reason that carries a count
def _option(
    champion: str, role: Role | None, why: list[Why], roles: tuple[list[RoleCount], bool]
) -> Option:
    head = next((w.rate for w in why if w.rate), Share(count=0, total=0))
    return Option(
        champion=champion,
        role=role,
        why=why,
        rate=head,
        roles=roles[0],
        flex=roles[1],
    )


def sureness(share: float, phase: int) -> Sureness | None:
    low, high = SURENESS[phase]
    if share >= high:
        return Sureness.sure
    return Sureness.open if share < low else None
