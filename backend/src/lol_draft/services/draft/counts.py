from collections import Counter, defaultdict, deque
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Protocol, Self

from lol_draft.core.draft import (
    META_GAMES,
    PLAYER_GAMES,
    SHOWN_GAMES,
    TEAM_GAMES,
    League,
    bucket_counts,
    pooled,
    presence_of,
    rates_of,
)
from lol_draft.core.evidence import Rate
from lol_draft.schemas.enums import Unit

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.services.rows import Seen


# what the Drafter reads: `Counts` walking the games (export, evaluation) or the app database's
# stored counters (`dao.counters.CounterDao`, the API)
class DraftCounts(Protocol):
    def games(self) -> int: ...
    def role_meta(self) -> dict[str, Counter[str]]: ...
    def presence(self) -> dict[str, dict[str, float]]: ...
    def league_bans(self, phase: int) -> Counter[str]: ...
    def player_rates(
        self, player: str | None, role: str, gone: frozenset[str]
    ) -> dict[str, float]: ...
    def shown_games(self, player: str, champion: str) -> Rate: ...
    def team_picks_in(
        self, team: str, phase: int
    ) -> tuple[Counter[tuple[str, str | None]], int]: ...
    def team_bans_in(self, team: str, phase: int) -> tuple[Counter[str], int]: ...
    def slots_at(self, team: str, seq: int) -> Counter[str | None]: ...
    def answers(self, role: str, enemy: str) -> Counter[str]: ...
    def pairs(self, mate: str) -> Counter[tuple[str, str | None]]: ...


# fed one game at a time in date order: a game never sees later ones
@dataclass(slots=True)
class Counts:
    player: dict[str, deque[str]] = field(default_factory=dict)
    team_picks: dict[str, deque[list[tuple[str, int, str | None]]]] = field(default_factory=dict)
    team_bans: dict[str, deque[list[tuple[str, int]]]] = field(default_factory=dict)
    role_slots: dict[str, deque[list[tuple[int, str | None]]]] = field(default_factory=dict)
    meta: deque[list[dict]] = field(default_factory=lambda: deque(maxlen=META_GAMES))
    answered: dict[tuple[str, str], Counter[str]] = field(default_factory=dict)
    paired: dict[str, Counter[tuple[str, str | None]]] = field(default_factory=dict)
    _role_meta: dict[str, Counter[str]] | None = None
    _presence: dict[str, dict[str, float]] | None = None

    @classmethod
    def of(cls, seen: Seen) -> Self:
        out = cls()
        for draft, lineup in games_in_order(seen):
            out.add(draft, lineup)
        return out

    # `draft`: the game's 20 actions in order; `lineup`: (team, role) -> player
    def add(self, draft: list[dict], lineup: dict[tuple[str, str], str]) -> None:
        self.meta.append(draft)
        self._role_meta = None
        self._presence = None
        for team in {a["team"] for a in draft}:
            picks = [a for a in draft if a["team"] == team and a["kind"] == "pick"]
            self._deque(self.team_picks, team, TEAM_GAMES).append(
                [(a["champion"], a["phase"], a["role"]) for a in picks]
            )
            self._deque(self.role_slots, team, TEAM_GAMES).append(
                [(a["seq"], a["role"]) for a in picks]
            )
            self._deque(self.team_bans, team, TEAM_GAMES).append(
                [
                    (a["champion"], a["phase"])
                    for a in draft
                    if a["team"] == team and a["kind"] == "ban" and a["champion"]
                ]
            )
            for i, a in enumerate(picks):
                for mate in picks[:i]:
                    self.paired.setdefault(mate["champion"], Counter())[
                        (a["champion"], a["role"])
                    ] += 1
        shown: dict[tuple[str | None, str], str] = {}
        for a in draft:
            if a["kind"] != "pick":
                continue
            if player := lineup.get((a["team"], a["role"])):
                self._deque(self.player, player, PLAYER_GAMES).append(a["champion"])
            for (role, team), enemy in shown.items():
                if role == a["role"] and team != a["team"] and role:
                    self.answered.setdefault((role, enemy), Counter())[a["champion"]] += 1
            shown[(a["role"], a["team"])] = a["champion"]

    @staticmethod
    def _deque[T](store: dict[str, deque[T]], key: str, size: int) -> deque[T]:
        if key not in store:
            store[key] = deque(maxlen=size)
        return store[key]

    # league picks over the last games, all leagues
    def role_meta(self) -> dict[str, Counter[str]]:
        if self._role_meta is None:
            out: dict[str, Counter[str]] = defaultdict(Counter)
            for draft in self.meta:
                for a in draft:
                    if a["kind"] == "pick" and a["role"]:
                        out[a["role"]][a["champion"]] += 1
            self._role_meta = out
        return self._role_meta

    def games(self) -> int:
        return len(self.meta)

    def banned(self) -> Counter[str]:
        return Counter(
            c
            for d in self.meta
            for c in {a["champion"] for a in d if a["kind"] == "ban" and a["champion"]}
        )

    def presence(self) -> dict[str, dict[str, float]]:
        if self._presence is None:
            self._presence = presence_of(self.role_meta(), self.banned(), self.games())
        return self._presence

    def league_bans(self, phase: int) -> Counter[str]:
        return Counter(
            a["champion"]
            for draft in self.meta
            for a in draft
            if a["kind"] == "ban" and a["phase"] == phase and a["champion"]
        )

    # own games by recency bucket, as the app database stores them (dao/counters.py)
    def player_rates(self, player: str | None, role: str, gone: frozenset[str]) -> dict[str, float]:
        history = self.player.get(player, ()) if player else ()
        own, total = pooled(bucket_counts(history), len(history))
        league = League(self.role_meta(), self.games(), self.presence())
        return rates_of(own, total, role, gone, league)

    def shown_games(self, player: str, champion: str) -> Rate:
        last = list(self.player.get(player, ()))[-SHOWN_GAMES:]
        return Rate(x=last.count(champion), n=len(last), unit=Unit.games)

    def team_picks_in(self, team: str, phase: int) -> tuple[Counter[tuple[str, str | None]], int]:
        games = self.team_picks.get(team, ())
        return Counter((c, r) for g in games for c, ph, r in g if ph == phase), len(games)

    def team_bans_in(self, team: str, phase: int) -> tuple[Counter[str], int]:
        games = self.team_bans.get(team, ())
        return Counter(c for g in games for c, ph in g if ph == phase), len(games)

    def slots_at(self, team: str, seq: int) -> Counter[str | None]:
        return Counter(r for g in self.role_slots.get(team, ()) for at, r in g if at == seq)

    def answers(self, role: str, enemy: str) -> Counter[str]:
        return self.answered.get((role, enemy), Counter())

    def pairs(self, mate: str) -> Counter[tuple[str, str | None]]:
        return self.paired.get(mate, Counter())


def games_in_order(seen: Seen) -> Iterable[tuple[list[dict], dict[tuple[str, str], str]]]:
    lineups: dict[str, dict[tuple[str, str], str]] = defaultdict(dict)
    for p in seen.players:
        if p["role"] is not None:
            lineups[p["game"]][(p["team"], p["role"])] = p["player"]
    drafts: dict[str, list[dict]] = defaultdict(list)
    for row in seen.draft:
        drafts[row["game"]].append(row)
    for g in seen.games:
        if g["game"] in drafts:
            yield drafts[g["game"]], lineups[g["game"]]
