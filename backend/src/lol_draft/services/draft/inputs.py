# What the draft lists weigh for each open champion. The same code feeds the fit
# (scripts/fit_draft_lists.py), the walk-forward test and the served lists.

import math
from typing import TYPE_CHECKING

from lol_draft.core.draft import ROLES
from lol_draft.core.tally import NONE, Tallies, side_of

if TYPE_CHECKING:
    from collections.abc import Callable, Collection, Mapping

    from lol_draft.core.tally import Cell, Tally
    from lol_draft.services.draft.counts import DraftCounts
    from lol_draft.services.draft.situation import Situation

type Rows = dict[str, list[float]]  # champion -> its inputs, in the order of the names below

PICK_INPUTS = (
    "own_open",
    "own_recent",
    "own_games",
    "meta_open",
    "meta60",
    "meta400",
    "league",
    "step",
    "pair",
    "answer",
    "against",
    "role",
    "banned60",
    "banned400",
    "team",
)
BAN_INPUTS = (
    "threat_open",
    "threat_recent",
    "threat",
    "faced_open",
    "faced",
    "side",
    "team",
    "step",
    "league_open",
    "league60",
    "league400",
    "own_league",
    "series",
    "own_pick",
    "role",
    "pair",
    "counter",
    "banned60",
    "same_turn",
    "side_recent",
    "turn_last",
)
FACES_OWN_PICK = 1.3  # a lane the banning team has already filled
LIFT_PRIOR = 8.0  # games of the usual rate added before a pairing is read
PHASES = (1, 2)


def _log(value: float, floor: float) -> float:
    return math.log(value + floor)


# the log share of its open games a champion was taken in, `games` of the usual share added
def _open(taken: float, shut: float, n: float, games: float, usual: float) -> float:
    return math.log((taken + games * usual + 1e-4) / (max(n - shut, 0.0) + games))


# the log of how much more often than usual a champion comes with, or against, another
def _lift(taken: float, n: float, usual: float) -> float:
    return math.log((taken + LIFT_PRIOR * usual) / (n + LIFT_PRIOR) / usual) if usual else 0.0


def _mean(tallies: list[Tally], champion: str, usual: float) -> float:
    if not tallies:
        return 0.0
    return sum(_lift(t.cells.get(champion, NONE).games, t.total, usual) for t in tallies) / len(
        tallies
    )


# one set of counts, read once: the league's parts are kept for the next question
class Inputs:
    def __init__(self, counts: DraftCounts) -> None:
        self.c = counts
        self.t: Tallies = counts.tallies()
        self._kept: dict[tuple, dict[str, tuple[float, ...]]] = {}
        roles = [self.t.of("pick", "", i) for i in range(len(ROLES))]
        self.champions = sorted(
            {c for t in (*roles, *(self.t.of("ban", "", p) for p in PHASES)) for c in t.cells}
        )
        shares = {
            c: sum(t.read().get(c, NONE).slow / (t.n or 1.0) for t in roles) for c in self.champions
        }
        whole = sum(shares.values()) or 1.0
        self.usual = {c: x / whole for c, x in shares.items()}  # its share of all picks

    def _keep(
        self, key: tuple, build: Callable[[], dict[str, tuple[float, ...]]]
    ) -> dict[str, tuple[float, ...]]:
        if key not in self._kept:
            self._kept[key] = build()
        return self._kept[key]

    # champion -> its share of the games, the log share of its open games, the recent one and logs
    def _role(self, role: int) -> dict[str, tuple[float, ...]]:
        def build() -> dict[str, tuple[float, ...]]:
            tally = self.t.of("pick", "", role)
            cells, n, fast = tally.read(), tally.n or 1.0, tally.fast_n or 1.0
            every = [self.t.of("pick", "", i).cells for i in range(len(ROLES))]
            whole = sum(x.slow for x in cells.values()) or 1.0
            out = {}
            for c in self.champions:
                x = cells.get(c, NONE)
                games = sum(r.get(c, NONE).games for r in every)
                out[c] = (
                    math.exp(_open(x.slow, x.shut, tally.n, 30, 0.003)),
                    x.slow / whole,
                    x.slow / n,
                    _open(x.fast, x.fast_shut, tally.fast_n, 10, x.slow / n),
                    _log(x.fast / fast, 0.01),
                    _log(x.slow / n, 0.004),
                    x.games / games if games else 0.0,
                )
            return out

        return self._keep(("role", role), build)

    # champion -> recent and slow ban rate in the phase
    def _bans(self, phase: int) -> dict[str, tuple[float, ...]]:
        def build() -> dict[str, tuple[float, ...]]:
            tally = self.t.of("ban", "", phase)
            cells, n, fast = tally.read(), tally.n or 1.0, tally.fast_n or 1.0
            return {
                c: (
                    x.fast / fast,
                    x.slow / n,
                    _open(x.fast, x.fast_shut, tally.fast_n, 10, x.slow / n),
                )
                for c in self.champions
                for x in (cells.get(c, NONE),)
            }

        return self._keep(("ban", phase), build)

    # champion -> the player's log share of its open games, recent share, slow share, games
    def _own(self, player: str | None, role: int) -> dict[str, tuple[float, ...]]:
        def build() -> dict[str, tuple[float, ...]]:
            tally, usual = self.t.of("own", player or ""), self._role(role)
            cells, n, fast = tally.read(), tally.n or 1.0, tally.fast_n or 1.0
            return {
                c: (
                    _open(x.slow, x.shut, tally.n, 3, usual[c][0]),
                    x.fast / fast,
                    x.slow / n,
                    x.games,
                )
                for c in self.champions
                for x in (cells.get(c, NONE),)
            }

        return self._keep(("own", player, role), build)

    @staticmethod
    def _recent(tally: Tally, floor: float) -> Callable[[str], float]:
        cells, n = tally.read(), tally.fast_n or 1.0
        return lambda c: _log(cells.get(c, NONE).fast / n, floor)

    @staticmethod
    def _names(picks: Collection[tuple[str, str | None]]) -> list[str]:
        return [c for c, _ in picks if c]

    def picks(self, s: Situation, role_name: str) -> Rows:
        role = ROLES.index(role_name)
        seat = s.lineups.get(s.team, {}).get(role_name)
        own, meta = self._own(seat.player if seat else None, role), self._role(role)
        bans = [self._bans(p) for p in PHASES]
        league = self._recent(self.t.of("pick", self.t.home.get(s.team, ""), role), 0.01)
        team = self._recent(self.t.of("picks", s.team, s.phase), 0.03)
        step = self.t.of("step", "", s.seq)
        steps = step.read()
        beside = [self.t.of("with", c) for c in self._names(s.picked.get(s.team, []))]
        facing = [self.t.of("foe", c) for c in self._names(s.picked.get(s.opponent, []))]
        enemy = next((c for c, r in s.picked.get(s.opponent, []) if r == role_name), None)
        answers = self.c.answers(role_name, enemy) if enemy else {}
        told = sum(answers.values())
        out = {}
        for c in self.champions:
            if c in s.gone:
                continue
            o, m, usual = own[c], meta[c], self.usual[c]
            at: Cell = steps.get(c, NONE)
            out[c] = [
                o[0],
                _log(o[1], 0.02),
                math.log1p(o[3]),
                *m[3:6],
                league(c),
                _open(at.slow, at.shut, step.n, 10, usual),
                _mean(beside, c, usual),
                _lift(answers.get(c, 0), told, m[1]) if enemy else 0.0,
                _mean(facing, c, usual),
                _log(m[6], 0.02),
                bans[0][c][0] + bans[1][c][0],
                bans[0][c][1] + bans[1][c][1],
                team(c),
            ]
        return out

    def bans(self, s: Situation) -> Rows:
        filled = {t: {r for _, r in s.picked.get(t, [])} for t in (s.team, s.opponent)}
        open_ = [i for i, r in enumerate(ROLES) if r not in filled[s.opponent]]
        threats = [
            (self._own(seat.player, i), FACES_OWN_PICK if ROLES[i] in filled[s.team] else 1.0)
            for i in open_
            if (seat := s.lineups.get(s.opponent, {}).get(ROLES[i]))
        ]
        mine = [
            self._own(seat.player, i)
            for i, r in enumerate(ROLES)
            if r not in filled[s.team] and (seat := s.lineups.get(s.team, {}).get(r))
        ]
        league, usual = self._bans(s.phase), [self._role(i) for i in open_]
        home = self.t.home.get(s.team, "")
        own_league = self._recent(self.t.of("ban", home, s.phase), 0.01)
        league_picks = [self._share(self.t.of("pick", home, i)) for i in open_]
        faced = self.t.of("against", s.opponent, s.phase)
        faced_cells, faced_recent = faced.read(), self._recent(faced, 0.02)
        side = self.t.of("side", s.team, side_of(s.seq, s.phase))
        sides, team = side.read(), self._recent(self.t.of("bans", s.team, s.phase), 0.02)
        side_recent, turn = self._recent(side, 0.02), self.t.of("turn", s.team, s.seq)
        turns, turn_n = turn.read(), turn.n or 1.0
        step = self.t.of("step", "", s.seq)
        steps, before = step.read(), s.series_bans.get(s.team, frozenset())
        beside = [self.t.of("with", c) for c in self._names(s.picked.get(s.opponent, []))]
        counters = self._counters(s, filled[s.opponent])
        any_ban = [self._bans(p) for p in PHASES]
        out = {}
        for c in self.champions:
            if c in s.gone:
                continue
            recent, slow, open_share = league[c]
            f, d, at = faced_cells.get(c, NONE), sides.get(c, NONE), steps.get(c, NONE)
            out[c] = [
                max((o[c][0] for o, _ in threats), default=-6.0),
                _log(sum(o[c][1] for o, _ in threats), 0.02),
                _log(max((w * o[c][2] for o, w in threats), default=0.0), 0.02),
                _open(f.slow, f.shut, faced.n, 5, recent),
                faced_recent(c),
                _open(d.slow, d.shut, side.n, 4, recent),
                team(c),
                _open(at.slow, at.shut, step.n, 20, slow / 3),
                open_share,
                _log(recent, 0.01),
                _log(slow, 0.004),
                own_league(c) if s.phase == 1 else _log(sum(p(c) for p in league_picks), 0.01),
                float(c in before),
                _log(max((o[c][2] for o in mine), default=0.0), 0.02),
                _log(sum(u[c][6] for u in usual), 0.02),
                _mean(beside, c, self.usual[c]),
                max(
                    (_lift(a.get(c, 0), n, usual_share[c][1]) for a, n, usual_share in counters),
                    default=0.0,
                ),
                any_ban[0][c][0] + any_ban[1][c][0],
                float(c == s.same_turn),
                side_recent(c),
                turns.get(c, NONE).slow / turn_n,
            ]
        return out

    @staticmethod
    def _share(tally: Tally) -> Callable[[str], float]:
        cells, n = tally.read(), tally.fast_n or 1.0
        return lambda c: cells.get(c, NONE).fast / n

    # the answers to the banning team's own picks in the lanes the opponent has not filled
    def _counters(
        self, s: Situation, filled: set[str | None]
    ) -> list[tuple[Mapping[str, int], int, dict[str, tuple[float, ...]]]]:
        out = []
        for champion, role in s.picked.get(s.team, []):
            if role and role not in filled:
                found = self.c.answers(role, champion)
                out.append((found, sum(found.values()), self._role(ROLES.index(role))))
        return out
