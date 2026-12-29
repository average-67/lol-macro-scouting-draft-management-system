# Fading counts of what was picked or banned and of what could not be: a champion nobody took says
# something only when it was open. The draft lists read every number they weigh from these.

from collections import defaultdict
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping

type TallyKey = tuple[str, str, int]  # kind, whose (a team, player, league or champion), slot

LONG = 1e9  # a half-life that never fades
# kind -> half-lives in games: the slow count and the fast one. A team's, a player's or a league's
# games come at a steady rate; those of every league together do not, because a second source adds
# five games for each one, so these fade by days
HALF_LIVES: dict[str, tuple[float, float]] = {
    "pick": (400, 60),  # a role's picks in one league
    "ban": (400, 60),  # a phase's bans, the same
    "own": (25, 5),  # a player's picks
    "picks": (20, 8),  # a team's picks in a phase
    "bans": (20, 8),  # a team's bans in a phase
    "against": (20, 8),  # the bans a team faces in a phase
    "side": (20, 4),  # a team's bans in a phase as first or second to pick
    "turn": (0.5, 0.5),  # a team's ban at one step: little more than its last one
    "with": (LONG, LONG),  # picks beside a champion
    "foe": (LONG, LONG),  # picks against a champion
}
EVERY_LEAGUE = (80, 12)  # days
DAY = 86400


@dataclass(slots=True)
class Cell:
    slow: float = 0.0
    shut: float = 0.0  # slow count of the games it was locked, banned or already picked in
    fast: float = 0.0
    fast_shut: float = 0.0
    games: int = 0
    at: float = 0.0


NONE = Cell()


class Tally:
    __slots__ = ("_read", "at", "cells", "fast_keep", "fast_n", "keep", "n", "total")

    def __init__(self, half_lives: tuple[float, float]) -> None:
        slow, fast = half_lives
        self.keep, self.fast_keep = 0.5 ** (1 / slow), 0.5 ** (1 / fast)
        self.cells: dict[str, Cell] = {}
        self.at = self._read = 0.0
        self.total = 0
        self.n = self.fast_n = 0.0

    # one game: `shut` maps a champion that was not open to its weight
    # `at`: its day, for a tally that fades by days
    def add(self, taken: Iterable[str], shut: Mapping[str, float], at: float | None = None) -> None:
        before, self.at = self.at, self.at + 1 if at is None else at
        self.n = self.n * self.keep ** (self.at - before) + 1
        self.fast_n = self.fast_n * self.fast_keep ** (self.at - before) + 1
        for champion in taken:
            cell = self._now(self.cells.setdefault(champion, Cell(at=self.at)))
            cell.slow += 1
            cell.fast += 1
            cell.games += 1
            self.total += 1
        for champion, weight in shut.items():
            if cell := self.cells.get(champion):
                self._now(cell)
                cell.shut += weight
                cell.fast_shut += weight

    def _now(self, cell: Cell) -> Cell:
        if back := self.at - cell.at:
            slow, fast = self.keep**back, self.fast_keep**back
            cell.slow *= slow
            cell.shut *= slow
            cell.fast *= fast
            cell.fast_shut *= fast
            cell.at = self.at
        return cell

    # every champion counted, faded to the latest game
    def read(self) -> dict[str, Cell]:
        if self._read != self.at:
            for cell in self.cells.values():
                self._now(cell)
            self._read = self.at
        return self.cells


EMPTY = Tally((LONG, LONG))


# every tally by its key, and the league each team played last
class Tallies:
    def __init__(self) -> None:
        self.held: dict[TallyKey, Tally] = {}
        self.home: dict[str, str] = {}
        self.day = 0.0

    def of(self, kind: str, key: str = "", slot: int = 0) -> Tally:
        return self.held.get((kind, key, slot), EMPTY)

    def _add(
        self, kind: str, key: str, slot: int, taken: Iterable[str], shut: Mapping[str, float]
    ) -> None:
        if (at := (kind, key, slot)) not in self.held:
            self.held[at] = Tally(HALF_LIVES[kind] if key else EVERY_LEAGUE)
        self.held[at].add(taken, shut, None if key else self.day)

    # `draft`: the game's actions in order; `players`: (team, champion) -> player; `locked`:
    # champions picked in the earlier games of the series
    def add(
        self,
        draft: list[dict],
        players: Mapping[tuple[str, str], str],
        league: str,
        locked: Iterable[str],
        roles: tuple[str, ...],
    ) -> None:
        draft = [a for a in draft if a["phase"]]  # an action past the 20 steps has no phase
        if not draft:
            return
        self.day = draft[0]["started_at"].timestamp() / DAY
        game = _Game(dict.fromkeys(locked, 1.0), [defaultdict(float) for _ in roles])
        for a in draft:
            if a["kind"] == "ban":
                game.ban(a)
            elif a["champion"] and a["role"]:
                game.pick(a, roles.index(a["role"]))
                if player := players.get((a["team"], a["champion"])):
                    self._add("own", player, 0, [a["champion"]], game.shut)
            if a["kind"] == "ban":
                self._add("turn", a["team"], a["seq"], [a["champion"]] if a["champion"] else [], {})
            if a["champion"]:
                self._add("step", "", a["seq"], [a["champion"]], game.shut)
                game.shut[a["champion"]] = 1.0
        self._leagues(game, league)
        for team in (teams := list(dict.fromkeys(a["team"] for a in draft))):
            self.home[team] = league
            for phase in (1, 2):
                self._team(game, team, phase, [x for x in teams if x != team])
            self._met(draft, team)

    def _leagues(self, game: _Game, league: str) -> None:
        for whose in ("", league) if league else ("",):
            for role, shut in enumerate(game.role_shut):
                self._add("pick", whose, role, game.in_role[role], shut)
            for phase in (1, 2):
                self._add("ban", whose, phase, game.bans["", phase], game.opened["", phase])

    def _team(self, game: _Game, team: str, phase: int, others: list[str]) -> None:
        taken, shut = game.bans[team, phase], game.opened[team, phase]
        self._add("bans", team, phase, taken, shut)
        self._add("picks", team, phase, game.picks[team, phase], {})
        if (team, phase) in game.side:
            self._add("side", team, game.side[team, phase], taken, shut)
        for other in others:
            self._add("against", other, phase, taken, shut)

    def _met(self, draft: list[dict], team: str) -> None:
        picks = [a for a in draft if a["kind"] == "pick" and a["champion"]]
        mine = [a["champion"] for a in picks if a["team"] == team]
        theirs = [a["champion"] for a in picks if a["team"] != team]
        for name in mine:
            self._add("with", name, 0, [x for x in mine if x != name], {})
            self._add("foe", name, 0, theirs, {})


# one game while its draft is read: who took what, and what was not open to whom
@dataclass(slots=True)
class _Game:
    shut: dict[str, float]
    role_shut: list[dict[str, float]]
    in_role: dict[int, list[str]] = field(default_factory=lambda: defaultdict(list))
    # (team, or "" for both, phase) -> bans, and what was shut when the phase's bans began
    bans: dict[tuple[str, int], list[str]] = field(default_factory=lambda: defaultdict(list))
    opened: dict[tuple[str, int], dict[str, float]] = field(
        default_factory=lambda: defaultdict(dict)
    )
    picks: dict[tuple[str, int], list[str]] = field(default_factory=lambda: defaultdict(list))
    side: dict[tuple[str, int], int] = field(default_factory=dict)

    def ban(self, a: dict) -> None:
        for who in ("", a["team"]):
            if (who, a["phase"]) not in self.opened:
                self.opened[who, a["phase"]] = dict(self.shut)
            if a["champion"]:
                self.bans[who, a["phase"]].append(a["champion"])
        self.side[a["team"], a["phase"]] = side_of(a["seq"], a["phase"])

    def pick(self, a: dict, role: int) -> None:
        self.in_role[role].append(a["champion"])
        self.picks[a["team"], a["phase"]].append(a["champion"])
        for gone in self.shut:
            self.role_shut[role][gone] += 0.5  # two picks a role and game


# a team's bans in a phase have one parity: which side of the draft it is on
def side_of(seq: int, phase: int) -> int:
    return seq % 2 + 2 * (phase - 1)
