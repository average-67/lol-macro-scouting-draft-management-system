# A champion's score is a sum of plain rates, each shown beside it as x/n:
# - player: the player's games on it, the last games weighing most (half-life 10 games), padded
#   with the league's picks in that role over its last 60 games (worth 16 games);
# - answer: teams that picked it into the enemy laner already shown in that role;
# - pair: teams that picked it beside a teammate already picked (weight 0.5);
# - presence: league bans per game over the last 60 games, for its main role only
#   (weight 0.4; +2.8 points of 2026 picks in the 5 shown, doc 24);
# - team: share of the team's last 15 games where it picked (or banned) it in this phase;
# - bans only: the opponent's players' picks in roles they still need (x1.3 in phase 2 for roles
#   our picks already fill, 20-T T1a), league bans per game in this phase, the team's own bans
#   earlier in the series (phase 1).
# Settings chosen on 2025 H2, scored on 2026 games; each step sees only earlier games.

from collections import Counter, defaultdict
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import Rate
from lol_draft.schemas.drafter import Option, Why
from lol_draft.schemas.enums import Role, Sureness, Unit, WhyCode

if TYPE_CHECKING:
    from lol_draft.services.draft.counts import DraftCounts
    from lol_draft.services.draft.situation import Seat, Situation

TEAM_PRIOR = 3
ANSWER_PRIOR = 5
PAIR_WEIGHT = 0.5  # teams' picks beside a teammate already picked
HABIT_WEIGHT = 0.5
LEAGUE_BAN_WEIGHT = 0.5
SERIES_BAN_WEIGHT = 0.1
FACES_OWN_PICK = 1.3
PHASE_TWO = 2
FLEX_SHARE = 0.2
PRESENCE_SHOWN = 0.2  # a pick's ban rate is named as a reason from here
SURE_SHARE = 0.74  # top fifth of 2025 H2 pick lists by top-5 share of the score
OPEN_SHARE = 0.60  # bottom fifth
SHOWN = 5  # 2026 test: a 6th name adds under 5 points of hits in every list

type Scored = list[tuple[float, Option]]


class Drafter:
    def __init__(self, counts: DraftCounts) -> None:
        self.c = counts

    # pick: each open role's list in the team's usual order; ban: one list
    def options(self, s: Situation, *, shown: int = SHOWN) -> list[Option]:
        if s.kind == "ban":
            return self.bans(s, shown)
        lists, _ = self.pick_lists(s, shown)
        return [o for role in self.role_order(s, list(lists)) for o in lists[role]]

    def open_roles(self, s: Situation, team: str) -> list[str]:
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
        return list({o.champion: o for _, o in reversed(picks)}.values())[::-1][:shown]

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
            sure = sureness(shares[role])
            out[role] = [
                (
                    round(score[c], 4),
                    Option(
                        champion=c,
                        role=Role(role),
                        sure=sure,
                        why=self._pick_why(s, lane, c, team),
                        flex=self.flex(c, role),
                    ),
                )
                for c in top
            ]
        return out, shares

    def _pick_why(
        self,
        s: Situation,
        lane: _Lane,
        champion: str,
        team: dict[tuple[str, str | None], tuple[float, Rate]],
    ) -> list[Why]:
        why = []
        role = lane.role
        if lane.seat and (played := self.c.shown_games(lane.seat.player, champion)).x:
            why.append(Why(code=WhyCode.player_plays, subject=lane.seat.name, rate=played))
        if lane.answers[champion]:
            rate = Rate(x=lane.answers[champion], n=lane.told, unit=Unit.times)
            why.append(Why(code=WhyCode.enemy_answers, subject=lane.enemy, rate=rate))
        if champion in lane.paired:
            mate, k, n = lane.paired[champion]
            rate = Rate(x=k, n=n, unit=Unit.times)
            why.append(Why(code=WhyCode.pair_with, subject=mate, rate=rate))
        if (champion, role) in team:
            rate = team[(champion, role)][1]
            why.append(Why(code=WhyCode.team_picks_phase, phase=s.phase, rate=rate))
        if (p := self.c.presence().get(role, {}).get(champion, 0.0)) >= PRESENCE_SHOWN:
            n = self.c.games()
            rate = Rate(x=round(p * n), n=n, unit=Unit.games)
            why.append(Why(code=WhyCode.league_bans_phase, rate=rate))
        if not why:
            n = self.c.games()
            rate = Rate(x=self.c.role_meta().get(role, Counter())[champion], n=n, unit=Unit.games)
            why.append(Why(code=WhyCode.league_picks_role, rate=rate))
        return why

    def flex(self, champion: str, role: str | None) -> list[Role]:
        meta = self.c.role_meta()
        total = sum(meta[r][champion] for r in meta)
        return [
            Role(r)
            for r in ROLES
            if r != role and total and meta.get(r, Counter())[champion] / total >= FLEX_SHARE
        ]

    # of the n picks in this role made beside that teammate, k were this champion; the strongest
    # teammate link is kept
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

    def _team_rates(self, s: Situation) -> dict[tuple[str, str | None], tuple[float, Rate]]:
        counts, n = self.c.team_picks_in(s.team, s.phase)
        open_roles = set(self.open_roles(s, s.team))
        return {
            key: (k / (n + TEAM_PRIOR), Rate(x=k, n=n, unit=Unit.games))
            for key, k in counts.items()
            if key[0] not in s.gone and key[1] in open_roles
        }

    def bans(self, s: Situation, shown: int = SHOWN) -> list[Option]:
        tally = _Tally()
        self._threat(s, tally)
        habit, n = self.c.team_bans_in(s.team, s.phase)
        for champion, k in habit.items():
            rate = Rate(x=k, n=n, unit=Unit.games)
            why = Why(code=WhyCode.team_bans_phase, phase=s.phase, rate=rate)
            tally.add(champion, HABIT_WEIGHT * k / (n + TEAM_PRIOR), why)
        if s.phase == 1:
            for champion in s.series_bans.get(s.team, frozenset()):
                tally.add(champion, SERIES_BAN_WEIGHT, Why(code=WhyCode.team_banned_series))
        league = self.c.league_bans(s.phase)
        games_seen = self.c.games()
        for champion, k in league.items():
            tally.add(champion, LEAGUE_BAN_WEIGHT * k / max(1, games_seen))
        out = []
        for c in tally.top(shown, s.gone):
            rate = Rate(x=league[c], n=games_seen, unit=Unit.games)
            why = [*tally.why[c], Why(code=WhyCode.league_bans_phase, phase=s.phase, rate=rate)]
            role = tally.role.get(c)
            out.append(
                Option(
                    champion=c,
                    role=Role(role) if role else None,
                    why=why,
                    flex=self.flex(c, role),
                )
            )
        return out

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
                why = Why(code=WhyCode.player_plays, subject=seat.name, rate=played)
                tally.add(champion, boost * rate, why if played.x else None)
                tally.claim(champion, role, rate)

    # the role this team filled most often at this pick step comes first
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


# the top and bottom fifths of 2025 H2 lists (evaluation rows "sure lists" / "open lists")
def sureness(share: float) -> Sureness | None:
    if share >= SURE_SHARE:
        return Sureness.sure
    return Sureness.open if share < OPEN_SHARE else None
