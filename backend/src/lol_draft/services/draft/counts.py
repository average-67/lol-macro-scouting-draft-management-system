from collections import Counter, defaultdict, deque
from dataclasses import dataclass, field
from itertools import pairwise
from typing import TYPE_CHECKING, Protocol, Self

from lol_draft.core.draft import (
    DRAFT_LEAGUE_GAMES,
    PLAYER_GAMES,
    RECENT_HALF_LIFE,
    SHOWN_GAMES,
    TEAM_GAMES,
    League,
    bucket_counts,
    pooled,
    presence_of,
    rates_of,
)
from lol_draft.core.evidence import Share

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.dao.build_reads import Seen


class DraftCounts(Protocol):
    def games(self) -> int: ...
    def role_meta(self) -> dict[str, Counter[str]]: ...
    def presence(self) -> dict[str, dict[str, float]]: ...
    def league_bans(self, phase: int) -> Counter[str]: ...
    def player_rates(
        self, player: str | None, role: str, gone: frozenset[str]
    ) -> dict[str, float]: ...
    def shown_games(self, player: str, champion: str) -> Share: ...
    def team_picks_in(
        self, team: str, phase: int
    ) -> tuple[Counter[tuple[str, str | None]], int]: ...
    def team_bans_in(self, team: str, phase: int) -> tuple[Counter[str], int]: ...
    def bans_against(self, team: str, phase: int) -> tuple[Counter[str], int]: ...
    def versus_bans(self, team: str, opponent: str, phase: int) -> tuple[Counter[str], int]: ...
    def recent_bans(self, team: str, phase: int) -> dict[str, float]: ...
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
    against: dict[str, deque[list[tuple[str, int]]]] = field(default_factory=dict)
    # team -> per game: (kind pick/ban, trigger champion, the team's reply or None)
    replies: dict[str, deque[list[tuple[str, str, str | None]]]] = field(default_factory=dict)
    # season -> (team, opponent) -> that team's bans in each of its games against the opponent
    versus: dict[int | None, dict[tuple[str, str], list[list[tuple[str, int]]]]] = field(
        default_factory=dict
    )
    # (phase, champion) -> the team's bans weighted 0.5 per RECENT_HALF_LIFE games back, and the
    # weight of all its games
    recent: dict[str, dict[tuple[int, str], float]] = field(default_factory=dict)
    recent_games: dict[str, float] = field(default_factory=dict)
    season: int | None = None
    meta: deque[list[dict]] = field(default_factory=lambda: deque(maxlen=DRAFT_LEAGUE_GAMES))
    answered: dict[tuple[str, str], Counter[str]] = field(default_factory=dict)
    paired: dict[str, Counter[tuple[str, str | None]]] = field(default_factory=dict)
    _role_meta: dict[str, Counter[str]] | None = None
    _presence: dict[str, dict[str, float]] | None = None

    @classmethod
    def of(cls, seen: Seen) -> Self:
        out = cls()
        for draft, lineup, season in games_in_order(seen):
            out.add(draft, lineup, season)
        return out

    # `draft`: the game's 20 actions in order; `lineup`: (team, champion) -> player
    def add(
        self, draft: list[dict], lineup: dict[tuple[str, str], str], season: int | None = None
    ) -> None:
        replies = self._replies(draft)
        self.meta.append(draft)
        self.season = season
        self._role_meta = None
        self._presence = None
        for team in {a["team"] for a in draft}:
            picks = [a for a in draft if a["team"] == team and a["kind"] == "pick"]
            self._deque(self.team_picks, team, TEAM_GAMES).append(
                [(a["champion"], a["phase"], a["role"]) for a in picks]
            )
            self._deque(self.replies, team, TEAM_GAMES).append(replies[team])
            self._deque(self.role_slots, team, TEAM_GAMES).append(
                [(a["seq"], a["role"]) for a in picks]
            )
            bans = self._bans(draft, team, own=True)
            self._deque(self.team_bans, team, TEAM_GAMES).append(bans)
            self._deque(self.against, team, TEAM_GAMES).append(self._bans(draft, team, own=False))
            self._decay(team, bans)
            for opponent in {a["team"] for a in draft} - {team}:
                self.versus.setdefault(season, {}).setdefault((team, opponent), []).append(bans)
            for i, a in enumerate(picks):
                for mate in picks[:i]:
                    self.paired.setdefault(mate["champion"], Counter())[
                        (a["champion"], a["role"])
                    ] += 1
        shown: dict[tuple[str | None, str], str] = {}
        for a in draft:
            if a["kind"] != "pick":
                continue
            if player := lineup.get((a["team"], a["champion"])):
                self._deque(self.player, player, PLAYER_GAMES).append(a["champion"])
            for (role, team), enemy in shown.items():
                if role == a["role"] and team != a["team"] and role:
                    self.answered.setdefault((role, enemy), Counter())[a["champion"]] += 1
            shown[(a["role"], a["team"])] = a["champion"]

    # pick-into-pick: the pick right after an enemy pick; ban-shield: the pick in the usual role of
    # a champion of the team that the enemy banned (before this game is counted)
    def _replies(self, draft: list[dict]) -> dict[str, list[tuple[str, str, str | None]]]:
        out: dict[str, list[tuple[str, str, str | None]]] = {a["team"]: [] for a in draft}
        picks = [a for a in draft if a["kind"] == "pick" and a["champion"]]
        for before, a in pairwise(picks):
            if before["team"] != a["team"]:
                out[a["team"]].append(("pick", before["champion"], a["champion"]))
        for ban in (a for a in draft if a["kind"] == "ban" and a["champion"]):
            by_role = {r: cs[ban["champion"]] for r, cs in self.role_meta().items()}
            role = max(by_role, key=lambda r: by_role[r]) if any(by_role.values()) else None
            for team in out.keys() - {ban["team"]}:
                own = {c for g in self.team_picks.get(team, ()) for c, _, _ in g}
                if role and ban["champion"] in own:
                    reply = next(
                        (
                            a["champion"]
                            for a in picks
                            if a["team"] == team and a["role"] == role and a["seq"] > ban["seq"]
                        ),
                        None,
                    )
                    out[team].append(("ban", ban["champion"], reply))
        return out

    @staticmethod
    def _bans(draft: list[dict], team: str, *, own: bool) -> list[tuple[str, int]]:
        return [
            (a["champion"], a["phase"])
            for a in draft
            if (a["team"] == team) == own and a["kind"] == "ban" and a["champion"]
        ]

    def _decay(self, team: str, bans: list[tuple[str, int]]) -> None:
        keep = 0.5 ** (1 / RECENT_HALF_LIFE)
        weights = self.recent.setdefault(team, {})
        for key in weights:
            weights[key] *= keep
        for champion, phase in bans:
            weights[phase, champion] = weights.get((phase, champion), 0.0) + 1.0
        self.recent_games[team] = self.recent_games.get(team, 0.0) * keep + 1.0

    @staticmethod
    def _deque[T](store: dict[str, deque[T]], key: str, size: int) -> deque[T]:
        if key not in store:
            store[key] = deque(maxlen=size)
        return store[key]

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

    def player_rates(self, player: str | None, role: str, gone: frozenset[str]) -> dict[str, float]:
        history = self.player.get(player, ()) if player else ()
        own, total = pooled(bucket_counts(history), len(history))
        league = League(self.role_meta(), self.games(), self.presence())
        return rates_of(own, total, role, gone, league)

    def shown_games(self, player: str, champion: str) -> Share:
        last = list(self.player.get(player, ()))[-SHOWN_GAMES:]
        return Share(count=last.count(champion), total=len(last))

    def team_picks_in(self, team: str, phase: int) -> tuple[Counter[tuple[str, str | None]], int]:
        games = self.team_picks.get(team, ())
        return Counter((c, r) for g in games for c, ph, r in g if ph == phase), len(games)

    def team_bans_in(self, team: str, phase: int) -> tuple[Counter[str], int]:
        games = self.team_bans.get(team, ())
        return Counter(c for g in games for c, ph in g if ph == phase), len(games)

    def bans_against(self, team: str, phase: int) -> tuple[Counter[str], int]:
        games = self.against.get(team, ())
        return Counter(c for g in games for c, ph in g if ph == phase), len(games)

    def versus_bans(self, team: str, opponent: str, phase: int) -> tuple[Counter[str], int]:
        games = self.versus.get(self.season, {}).get((team, opponent), ())
        return Counter(c for g in games for c, ph in g if ph == phase), len(games)

    def recent_bans(self, team: str, phase: int) -> dict[str, float]:
        total = self.recent_games.get(team, 0.0)
        return {c: w / total for (ph, c), w in self.recent.get(team, {}).items() if ph == phase}

    def slots_at(self, team: str, seq: int) -> Counter[str | None]:
        return Counter(r for g in self.role_slots.get(team, ()) for at, r in g if at == seq)

    def answers(self, role: str, enemy: str) -> Counter[str]:
        return self.answered.get((role, enemy), Counter())

    def pairs(self, mate: str) -> Counter[tuple[str, str | None]]:
        return self.paired.get(mate, Counter())


def games_in_order(
    seen: Seen,
) -> Iterable[tuple[list[dict], dict[tuple[str, str], str], int | None]]:
    lineups: dict[str, dict[tuple[str, str], str]] = defaultdict(dict)
    for p in seen.players:
        if p["champion"] is not None:
            lineups[p["game"]][(p["team"], p["champion"])] = p["player"]
    drafts: dict[str, list[dict]] = defaultdict(list)
    for row in seen.draft:
        drafts[row["game"]].append(row)
    for g in seen.games:
        if g["game"] in drafts:
            yield drafts[g["game"]], lineups[g["game"]], g.get("season")
