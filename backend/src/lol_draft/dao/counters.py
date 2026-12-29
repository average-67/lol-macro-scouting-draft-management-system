from collections import Counter, defaultdict
from dataclasses import dataclass, field
from functools import cached_property
from typing import TYPE_CHECKING, Self

from sqlalchemy import case, select

from lol_draft.core.draft import ROLES, SHOWN_GAMES, League, pooled, presence_of, rates_of
from lol_draft.core.evidence import Share
from lol_draft.core.rating import Fit, Ratings
from lol_draft.core.tally import LONG, Cell, Tallies, Tally
from lol_draft.dao.app_schema import COUNTERS, lineups, team_champions, team_goals

if TYPE_CHECKING:
    from sqlalchemy import Engine
HOME = "home"  # the kind of the draft_tally rows that name a team's league
# the tables whose row order the readers keep: lineups top to support, champion lists by name
ORDER = {
    lineups.name: (lineups.c.team, case({r: i for i, r in enumerate(ROLES)}, value=lineups.c.role)),
    team_goals.name: (team_goals.c.team, team_goals.c.goal),
    team_champions.name: (
        team_champions.c.team,
        team_champions.c.kind,
        team_champions.c.player,
        team_champions.c.champion,
    ),
}


# the team's (games, counter) pair; a new Counter only when the team is new
def _held[K](held: dict[str, tuple[int, Counter[K]]], team: str, games: int) -> Counter[K]:
    if team not in held:
        held[team] = (games, Counter())
    return held[team][1]


@dataclass(slots=True)
class _Loaded:
    meta_games: int = 0
    meta: dict[str, Counter[str]] = field(default_factory=lambda: defaultdict(Counter))
    banned: Counter[str] = field(default_factory=Counter)
    phase_bans: dict[int, Counter[str]] = field(default_factory=lambda: defaultdict(Counter))
    patches: Counter[str] = field(default_factory=Counter)
    pool: dict[str, tuple[int, dict[str, list[int]]]] = field(default_factory=dict)
    picks: dict[str, tuple[int, Counter[tuple[int, str, str | None]]]] = field(default_factory=dict)
    bans_by: dict[str, tuple[int, Counter[tuple[int, str]]]] = field(default_factory=dict)
    against: dict[str, tuple[int, Counter[tuple[int, str]]]] = field(default_factory=dict)
    versus: dict[tuple[str, str], tuple[int, Counter[tuple[int, str]]]] = field(
        default_factory=dict
    )
    faded: Tallies = field(default_factory=Tallies)
    goals: dict[str, dict[str, tuple[int, int]]] = field(default_factory=lambda: defaultdict(dict))
    slots: dict[str, Counter[tuple[int, str | None]]] = field(
        default_factory=lambda: defaultdict(Counter)
    )
    answers: dict[tuple[str, str], Counter[str]] = field(
        default_factory=lambda: defaultdict(Counter)
    )
    replies: dict[tuple[str, str, str, str], tuple[int, Counter[str]]] = field(default_factory=dict)
    reply_events: dict[str, str] = field(default_factory=dict)
    pairs: dict[str, Counter[tuple[str, str | None]]] = field(
        default_factory=lambda: defaultdict(Counter)
    )
    lineups: dict[str, dict[str, str]] = field(default_factory=lambda: defaultdict(dict))
    champions: dict[tuple[str, str], dict[str, list[str]]] = field(default_factory=dict)
    usual: dict[str, str] = field(default_factory=dict)
    main: dict[str, str] = field(default_factory=dict)
    ratings: list[tuple[str, float, int, int]] = field(default_factory=list)
    fit: Fit = field(default_factory=Fit)
    draft_term: tuple[float, int, float] = (0.0, 0, 0.0)
    records: dict[str, list[int]] = field(default_factory=dict)
    strength: dict[str, dict[str, tuple[int, float]]] = field(
        default_factory=lambda: defaultdict(dict)
    )
    met: dict[tuple[str, str], dict[str, tuple[int, int, float]]] = field(
        default_factory=lambda: defaultdict(dict)
    )

    def add(self, table: str, row: tuple) -> None:
        getattr(self, f"_{table}")(row)

    def _draft_meta(self, row: tuple) -> None:
        kind, key, champion, k, self.meta_games = row
        if kind == "pick":
            self.meta[key][champion] = k
        elif kind == "banned":
            self.banned[champion] = k
        elif kind == "patch":
            self.patches[key] = k
        else:
            self.phase_bans[int(key)][champion] = k

    def _player_pool(self, row: tuple) -> None:
        handle, champion, *ks, games = row
        self.pool.setdefault(handle, (games, {}))[1][champion] = ks

    def _team_draft(self, row: tuple) -> None:
        team, kind, phase, role, champion, k, games = row
        if kind == "pick":
            _held(self.picks, team, games)[(phase, champion, role)] = k
        elif kind == "against":
            _held(self.against, team, games)[(phase, champion)] = k
        else:
            _held(self.bans_by, team, games)[(phase, champion)] = k

    def _team_versus(self, row: tuple) -> None:
        team, opponent, phase, champion, k, games = row
        found = self.versus.setdefault((team, opponent), (games, Counter()))
        found[1][(phase, champion)] = k

    # the row without a champion holds the tally's own games, or the league a team plays in
    def _draft_tally(self, row: tuple) -> None:
        kind, key, slot, champion, *cell, games = row
        if kind == HOME:
            self.faded.home[key] = champion
            return
        at = (kind, key, slot)
        tally = self.faded.held.get(at) or self.faded.held.setdefault(at, Tally((LONG, LONG)))
        if champion:
            tally.cells[champion] = Cell(*cell, games)
        else:
            tally.n, tally.fast_n, tally.total = cell[0], cell[2], games

    def _team_goals(self, row: tuple) -> None:
        team, goal, x, n = row
        self.goals[team][goal] = (x, n)

    def _role_slots(self, row: tuple) -> None:
        team, seq, role, k = row
        self.slots[team][(seq, role)] = k

    def _role_answers(self, row: tuple) -> None:
        role, enemy, champion, k = row
        self.answers[role, enemy][champion] = k

    def _pick_reply(self, row: tuple) -> None:
        event, team, rule, trigger, champion, k, games = row
        self.replies.setdefault((event, team, rule, trigger), (games, Counter()))[1][champion] = k
        if team:
            self.reply_events[team] = event

    def _pairs(self, row: tuple) -> None:
        mate, role, champion, k = row
        self.pairs[mate][champion, role] = k

    def _lineups(self, row: tuple) -> None:
        team, role, player = row
        self.lineups[team][role] = player

    def _team_champions(self, row: tuple) -> None:
        team, kind, player, champion = row
        self.champions.setdefault((team, kind), {}).setdefault(player, []).append(champion)

    def _champion_roles(self, row: tuple) -> None:
        champion, usual, main = row
        self.usual[champion], self.main[champion] = usual, main

    def _team_rating(self, row: tuple) -> None:
        self.ratings.append(row)

    def _rating_fit(self, row: tuple) -> None:
        scale, side, *draft = row
        self.fit, self.draft_term = Fit(scale, side), (draft[0], draft[1], draft[2])

    def _champion_record(self, row: tuple) -> None:
        champion, games, wins = row
        self.records[champion] = [wins, games]

    def _lane_strength(self, row: tuple) -> None:
        role, champion, games, strength = row
        self.strength[role][champion] = (games, strength)

    def _lane_pairs(self, row: tuple) -> None:
        role, champion, opponent, n, behind, total = row
        self.met[(role, champion)][opponent] = (n, behind, total)


class CounterDao:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    @classmethod
    def from_rows(cls, rows: dict[str, list[dict]], faded: Tallies | None = None) -> Self:
        out = cls.__new__(cls)
        loaded = _Loaded(faded=faded or Tallies())
        for table in COUNTERS:
            add = getattr(loaded, f"_{table.name}")
            names = [column.name for column in table.columns]
            for row in rows.get(table.name, []):
                add(tuple(map(row.__getitem__, names)))
        out.__dict__["_c"] = loaded
        return out

    @cached_property
    def _c(self) -> _Loaded:
        out = _Loaded()
        with self.engine.connect() as db:
            for table in COUNTERS:
                for row in db.execute(select(table).order_by(*ORDER.get(table.name, ()))):
                    out.add(table.name, tuple(row))
        return out

    # the counter tables read now: the first draft request otherwise loads them (115 ms)
    def warm(self) -> None:
        _ = self._presence

    @cached_property
    def _presence(self) -> dict[str, dict[str, float]]:
        return presence_of(self._c.meta, self._c.banned, self._c.meta_games)

    def games(self) -> int:
        return self._c.meta_games

    def role_meta(self) -> dict[str, Counter[str]]:
        return defaultdict(Counter, self._c.meta)

    def presence(self) -> dict[str, dict[str, float]]:
        return self._presence

    def league_bans(self, phase: int) -> Counter[str]:
        return self._c.phase_bans.get(phase, Counter())

    def player_rates(self, player: str | None, role: str, gone: frozenset[str]) -> dict[str, float]:
        games, counts = self._c.pool.get(player or "", (0, {}))
        own, total = pooled(counts, games)
        league = League(self._c.meta, self._c.meta_games, self._presence)
        return rates_of(own, total, role, gone, league)

    def shown_games(self, player: str, champion: str) -> Share:
        games, counts = self._c.pool.get(player, (0, {}))
        x = sum(counts.get(champion, [0, 0])[:2])
        return Share(count=x, total=min(games, SHOWN_GAMES))

    def team_picks_in(self, team: str, phase: int) -> tuple[Counter[tuple[str, str | None]], int]:
        n, counts = self._c.picks.get(team, (0, Counter()))
        return Counter({(c, r): k for (ph, c, r), k in counts.items() if ph == phase}), n

    def team_bans_in(self, team: str, phase: int) -> tuple[Counter[str], int]:
        n, counts = self._c.bans_by.get(team, (0, Counter()))
        return Counter({c: k for (ph, c), k in counts.items() if ph == phase}), n

    def bans_against(self, team: str, phase: int) -> tuple[Counter[str], int]:
        n, counts = self._c.against.get(team, (0, Counter()))
        return Counter({c: k for (ph, c), k in counts.items() if ph == phase}), n

    def versus_bans(self, team: str, opponent: str, phase: int) -> tuple[Counter[str], int]:
        n, counts = self._c.versus.get((team, opponent), (0, Counter()))
        return Counter({c: k for (ph, c), k in counts.items() if ph == phase}), n

    def tallies(self) -> Tallies:
        return self._c.faded

    # goal -> (games they took it first, their latest games counted)
    def goals(self, team: str) -> dict[str, tuple[int, int]]:
        return self._c.goals.get(team, {})

    def slots_at(self, team: str, seq: int) -> Counter[str | None]:
        found = self._c.slots.get(team, Counter())
        return Counter({r: k for (at, r), k in found.items() if at == seq})

    def answers(self, role: str, enemy: str) -> Counter[str]:
        return self._c.answers.get((role, enemy), Counter())

    # the event of the team's latest game: its reply lists are of that event
    def reply_event(self, team: str) -> str | None:
        return self._c.reply_events.get(team)

    # champion -> picks after the trigger, and the team-games the trigger came up in; team "" is
    # the league, event "all" every event, trigger "" the unconditioned list
    def replies(self, event: str, team: str, rule: str, trigger: str) -> tuple[Counter[str], int]:
        n, counts = self._c.replies.get((event, team, rule, trigger), (0, Counter()))
        return counts, n

    def pairs(self, mate: str) -> Counter[tuple[str, str | None]]:
        return self._c.pairs.get(mate, Counter())

    def patches(self) -> Counter[str]:
        return self._c.patches

    # role -> player of the team's latest game, top to support as written
    def lineup(self, team: str) -> dict[str, str]:
        return self._c.lineups.get(team, {})

    # kind seen_split or played: the team's champions; comfort: player -> champions
    def team_champions(self, team: str, kind: str) -> dict[str, list[str]]:
        return self._c.champions.get((team, kind), {})

    def usual_roles(self) -> dict[str, str]:
        return self._c.usual

    def main_role(self, champion: str) -> str | None:
        return self._c.main.get(champion)

    def team_ratings(self) -> Ratings:
        return Ratings.stored(self._c.ratings, self._c.fit)

    # the win_draft test's (weight, games, Brier gain); weight 0 when it did not run
    def draft_term(self) -> tuple[float, int, float]:
        return self._c.draft_term

    # champion -> [wins, games] over every game up to the export
    def champion_records(self) -> dict[str, list[int]]:
        return self._c.records

    def lane_strength(self, role: str) -> dict[str, tuple[int, float]]:
        return self._c.strength.get(role, {})

    # opponent -> (meetings, meetings with `champion` behind, its summed gold deficit)
    def lane_meetings(self, role: str, champion: str) -> dict[str, tuple[int, int, float]]:
        return self._c.met.get((role, champion), {})
