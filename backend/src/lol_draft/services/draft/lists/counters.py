from collections import Counter, defaultdict
from dataclasses import dataclass, field
from functools import cached_property
from typing import TYPE_CHECKING, Any, Self

from lol_draft.core.draft.pools import SHOWN_GAMES, League, pooled, presence_of, rates_of
from lol_draft.core.numbers.evidence import Share
from lol_draft.core.numbers.rating import Fit, Ratings
from lol_draft.core.numbers.tally import LONG, Cell, Tallies, Tally

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping

type Row = dict[str, Any]

HOME = "home"
BUCKETS = ("b0", "b1", "b2", "b3")


def _held[K](held: dict[str, tuple[int, Counter[K]]], team: str, games: int) -> Counter[K]:
    return held.setdefault(team, (games, Counter()))[1]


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

    def add(self, table: str, rows: Iterable[Row]) -> None:
        add = getattr(self, f"add_{table}")
        for row in rows:
            add(row)

    def add_draft_meta(self, r: Row) -> None:
        self.meta_games = r["games"]
        match r["kind"]:
            case "pick":
                self.meta[r["key"]][r["champion"]] = r["k"]
            case "banned":
                self.banned[r["champion"]] = r["k"]
            case "patch":
                self.patches[r["key"]] = r["k"]
            case _:
                self.phase_bans[int(r["key"])][r["champion"]] = r["k"]

    def add_player_pool(self, r: Row) -> None:
        pool = self.pool.setdefault(r["handle"], (r["games"], {}))[1]
        pool[r["champion"]] = [r[bucket] for bucket in BUCKETS]

    def add_team_draft(self, r: Row) -> None:
        team, games = r["team"], r["games"]
        if r["kind"] == "pick":
            _held(self.picks, team, games)[r["phase"], r["champion"], r["role"]] = r["k"]
        else:
            held = self.against if r["kind"] == "against" else self.bans_by
            _held(held, team, games)[r["phase"], r["champion"]] = r["k"]

    def add_team_versus(self, r: Row) -> None:
        pair = (r["team"], r["opponent"])
        self.versus.setdefault(pair, (r["games"], Counter()))[1][r["phase"], r["champion"]] = r["k"]

    def add_draft_tally(self, r: Row) -> None:
        if r["kind"] == HOME:
            self.faded.home[r["key"]] = r["champion"]
            return
        at = (r["kind"], r["key"], r["slot"])
        tally = self.faded.held.setdefault(at, Tally((LONG, LONG)))
        if r["champion"]:
            counts = (r["slow"], r["shut"], r["fast"], r["fast_shut"], r["games"])
            tally.cells[r["champion"]] = Cell(*counts)
        else:
            tally.n, tally.fast_n, tally.total = r["slow"], r["fast"], r["games"]

    def add_team_goals(self, r: Row) -> None:
        self.goals[r["team"]][r["goal"]] = (r["x"], r["n"])

    def add_role_slots(self, r: Row) -> None:
        self.slots[r["team"]][r["seq"], r["role"]] = r["k"]

    def add_role_answers(self, r: Row) -> None:
        self.answers[r["role"], r["enemy"]][r["champion"]] = r["k"]

    def add_pick_reply(self, r: Row) -> None:
        key = (r["event"], r["team"], r["rule"], r["trigger"])
        self.replies.setdefault(key, (r["games"], Counter()))[1][r["champion"]] = r["k"]
        if r["team"]:
            self.reply_events[r["team"]] = r["event"]

    def add_pairs(self, r: Row) -> None:
        self.pairs[r["mate"]][r["champion"], r["role"]] = r["k"]

    def add_lineups(self, r: Row) -> None:
        self.lineups[r["team"]][r["role"]] = r["player"]

    def add_team_champions(self, r: Row) -> None:
        by_player = self.champions.setdefault((r["team"], r["kind"]), {})
        by_player.setdefault(r["player"], []).append(r["champion"])

    def add_champion_roles(self, r: Row) -> None:
        self.usual[r["champion"]], self.main[r["champion"]] = r["usual"], r["main"]

    def add_team_rating(self, r: Row) -> None:
        self.ratings.append((r["team"], r["rating"], r["games"], r["wins"]))

    def add_rating_fit(self, r: Row) -> None:
        self.fit = Fit(r["scale"], r["side"])
        self.draft_term = (r["weight"], r["games"], r["gain"])

    def add_champion_record(self, r: Row) -> None:
        self.records[r["champion"]] = [r["wins"], r["games"]]

    def add_lane_strength(self, r: Row) -> None:
        self.strength[r["role"]][r["champion"]] = (r["games"], r["strength"])

    def add_lane_pairs(self, r: Row) -> None:
        met = self.met[r["role"], r["champion"]]
        met[r["opponent"]] = (r["n"], r["behind"], r["total"])


class Counters:
    def __init__(self, loaded: _Loaded) -> None:
        self._c = loaded

    @classmethod
    def from_rows(cls, rows: Mapping[str, Iterable[Row]], faded: Tallies | None = None) -> Self:
        loaded = _Loaded(faded=faded or Tallies())
        for table, found in rows.items():
            loaded.add(table, found)
        return cls(loaded)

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

    def goals(self, team: str) -> dict[str, tuple[int, int]]:
        return self._c.goals.get(team, {})

    def slots_at(self, team: str, seq: int) -> Counter[str | None]:
        found = self._c.slots.get(team, Counter())
        return Counter({r: k for (at, r), k in found.items() if at == seq})

    def answers(self, role: str, enemy: str) -> Counter[str]:
        return self._c.answers.get((role, enemy), Counter())

    def reply_event(self, team: str) -> str | None:
        return self._c.reply_events.get(team)

    def replies(self, event: str, team: str, rule: str, trigger: str) -> tuple[Counter[str], int]:
        n, counts = self._c.replies.get((event, team, rule, trigger), (0, Counter()))
        return counts, n

    def pairs(self, mate: str) -> Counter[tuple[str, str | None]]:
        return self._c.pairs.get(mate, Counter())

    def patches(self) -> Counter[str]:
        return self._c.patches

    def lineup(self, team: str) -> dict[str, str]:
        return self._c.lineups.get(team, {})

    def team_champions(self, team: str, kind: str) -> dict[str, list[str]]:
        return self._c.champions.get((team, kind), {})

    def usual_roles(self) -> dict[str, str]:
        return self._c.usual

    def main_role(self, champion: str) -> str | None:
        return self._c.main.get(champion)

    def team_ratings(self) -> Ratings:
        return Ratings.stored(self._c.ratings, self._c.fit)

    def draft_term(self) -> tuple[float, int, float]:
        return self._c.draft_term

    def champion_records(self) -> dict[str, list[int]]:
        return self._c.records

    def lane_strength(self, role: str) -> dict[str, tuple[int, float]]:
        return self._c.strength.get(role, {})

    def lane_meetings(self, role: str, champion: str) -> dict[str, tuple[int, int, float]]:
        return self._c.met.get((role, champion), {})
