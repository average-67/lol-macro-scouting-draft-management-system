import math
from typing import TYPE_CHECKING

from lol_draft.core.draft.pools import ROLES
from lol_draft.core.numbers.tally import NONE, Tallies, side_of

if TYPE_CHECKING:
    from collections.abc import Callable

    from lol_draft.core.numbers.tally import Tally
    from lol_draft.services.draft.lists.counts import DraftCounts
    from lol_draft.services.draft.situation import Situation

type Shares = dict[str, float]

FACES_OWN_PICK = 1.3
SERIES_BONUS = 0.5
TEAM_FLOOR = 0.02
NO_THREAT = math.exp(-6.0)
OPEN_FLOOR = 1e-4
META_PRIOR = 0.003
META_PRIOR_GAMES = 30
RECENT_PRIOR_GAMES = 10
FACED_PRIOR_GAMES = 5
OWN_PRIOR_GAMES = 3
PHASES = (1, 2)


def _open(taken: float, shut: float, n: float, games: float, usual: float) -> float:
    return (taken + games * usual + OPEN_FLOOR) / (max(n - shut, 0.0) + games)


def _recent(tally: Tally) -> Callable[[str], float]:
    cells, n = tally.read(), tally.fast_n or 1.0
    return lambda c: cells.get(c, NONE).fast / n


class Inputs:
    def __init__(self, counts: DraftCounts) -> None:
        self.c = counts
        self.t: Tallies = counts.tallies()
        self._kept: dict[tuple, dict] = {}
        roles = [self.t.of("pick", "", i) for i in range(len(ROLES))]
        self.champions = sorted(
            {c for t in (*roles, *(self.t.of("ban", "", p) for p in PHASES)) for c in t.cells}
        )

    def _keep[T](self, key: tuple, build: Callable[[], dict[str, T]]) -> dict[str, T]:
        if key not in self._kept:
            self._kept[key] = build()
        return self._kept[key]

    def _role(self, role: int) -> dict[str, tuple[float, float]]:
        def build() -> dict[str, tuple[float, float]]:
            tally = self.t.of("pick", "", role)
            cells, n = tally.read(), tally.n or 1.0
            return {
                c: (
                    _open(x.slow, x.shut, tally.n, META_PRIOR_GAMES, META_PRIOR),
                    _open(x.fast, x.fast_shut, tally.fast_n, RECENT_PRIOR_GAMES, x.slow / n),
                )
                for c in self.champions
                for x in (cells.get(c, NONE),)
            }

        return self._keep(("role", role), build)

    def _bans(self, phase: int) -> dict[str, tuple[float, float]]:
        def build() -> dict[str, tuple[float, float]]:
            tally = self.t.of("ban", "", phase)
            cells, n, fast = tally.read(), tally.n or 1.0, tally.fast_n or 1.0
            return {
                c: (
                    x.fast / fast,
                    _open(x.fast, x.fast_shut, tally.fast_n, RECENT_PRIOR_GAMES, x.slow / n),
                )
                for c in self.champions
                for x in (cells.get(c, NONE),)
            }

        return self._keep(("ban", phase), build)

    def _own(self, player: str | None, role: int) -> dict[str, tuple[float, float]]:
        def build() -> dict[str, tuple[float, float]]:
            tally, usual = self.t.of("own", player or ""), self._role(role)
            cells, n = tally.read(), tally.n or 1.0
            return {
                c: (_open(x.slow, x.shut, tally.n, OWN_PRIOR_GAMES, usual[c][0]), x.slow / n)
                for c in self.champions
                for x in (cells.get(c, NONE),)
            }

        return self._keep(("own", player, role), build)

    def picks(self, s: Situation, role_name: str) -> Shares:
        role = ROLES.index(role_name)
        seat = s.lineups.get(s.team, {}).get(role_name)
        own, meta = self._own(seat.player if seat else None, role), self._role(role)
        return {c: own[c][0] + meta[c][1] for c in self.champions if c not in s.gone}

    def bans(self, s: Situation) -> Shares:
        filled = {t: {r for _, r in s.picked.get(t, [])} for t in (s.team, s.opponent)}
        theirs = s.lineups.get(s.opponent, {})
        threats = [
            (self._own(theirs[r].player, i), FACES_OWN_PICK if r in filled[s.team] else 1.0)
            for i, r in enumerate(ROLES)
            if r not in filled[s.opponent] and theirs.get(r)
        ]
        league = self._bans(s.phase)
        faced = self.t.of("against", s.opponent, s.phase)
        team = _recent(self.t.of("bans", s.team, s.phase))
        champions = [c for c in self.champions if c not in s.gone]
        if s.phase == 1:
            side = _recent(self.t.of("side", s.team, side_of(s.seq, s.phase)))
            faced_recent = _recent(faced)
            before = s.series_bans.get(s.team, frozenset())
            return {
                c: team(c)
                + side(c)
                + league[c][0]
                + faced_recent(c)
                + max((w * o[c][1] for o, w in threats), default=0.0)
                + SERIES_BONUS * ((c in before) + (c == s.same_turn))
                for c in champions
            }
        cells = faced.read()
        return {
            c: (team(c) + TEAM_FLOOR)
            * league[c][1]
            * _open(f.slow, f.shut, faced.n, FACED_PRIOR_GAMES, league[c][0])
            * max((o[c][0] for o, _ in threats), default=NO_THREAT)
            for c in champions
            for f in (cells.get(c, NONE),)
        }
