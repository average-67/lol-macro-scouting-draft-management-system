import math
from bisect import bisect
from collections import defaultdict
from dataclasses import dataclass
from itertools import groupby, pairwise
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from collections.abc import Iterable, Iterator, Mapping

# Elo over game results, read before it is updated, so a game is never in its own rating. The
# step and the carry are fixed model settings (set on the 2025 games, 2026 stays held out); the
# scale of the rating gap and the blue-side advantage are fitted by logistic regression on the
# games before the one scored, never on it, and on the starter games only: GRID's terms allow no
# fitting on Open Access rows (docs/deploy.md, 8.3). A team's strength is its own rating plus the
# mean rating of its latest five, so a new player brings what they won elsewhere. Chosen on the
# starter games of 2025: a Brier score of 0.2153 against 0.2172 with the team rating alone.
START = 1500.0
K = 32.0  # rating points a game moves
CARRY = 0.25  # the share of its distance from 1500 a rating keeps into the next season
PLAYER_CARRY = 0.625  # the same for a player
SETTLED = 8  # games after which the extra step of a new team or player has halved
READY = 10  # games a team needs before its rating is read
FIT_FROM = 100  # games before the scale and the side are fitted; until then the textbook scale
TEXTBOOK = math.log(10) / 400
FIT_SOURCE = "grid"
SINGULAR = 1e-12  # a fit with no spread in the gaps is left as it was
NEWTON = 3  # steps per refit, from the last fit
BANDS = (0.3, 0.4, 0.5, 0.6, 0.7)  # the cuts of the win-chance bands


CUTS = (0.0, *BANDS, 1.0)
BAND_KEYS = [f"{round(a * 100)}_{round(b * 100)}" for a, b in pairwise(CUTS)]


def band_of(p: float) -> str:
    return BAND_KEYS[bisect(BANDS, p)]


# logit P(blue) = scale * (blue rating - red rating) + side
@dataclass
class Fit:
    scale: float = TEXTBOOK
    side: float = 0.0

    def p_blue(self, gap: float) -> float:
        return 1 / (1 + math.exp(-(self.scale * gap + self.side)))

    def refit(self, gaps: list[float], blue_won: list[bool]) -> None:
        for _ in range(NEWTON):
            g_s = g_b = h_ss = h_sb = h_bb = 0.0
            for gap, won in zip(gaps, blue_won, strict=True):
                p = self.p_blue(gap)
                e, w = won - p, p * (1 - p)
                g_s += e * gap
                g_b += e
                h_ss += w * gap * gap
                h_sb += w * gap
                h_bb += w
            det = h_ss * h_bb - h_sb**2
            if det <= SINGULAR:
                return
            self.scale += (h_bb * g_s - h_sb * g_b) / det
            self.side += (h_ss * g_b - h_sb * g_s) / det


# each game with its players by team; a row of `players` is one player in one game
def with_fives(
    games: Iterable[dict[str, Any]], players: Iterable[Mapping[str, Any]]
) -> list[dict[str, Any]]:
    five: dict[tuple[str, str], list[str]] = defaultdict(list)
    for p in players:
        five[p["game"], p["team"]].append(p["player"])
    return [
        {**g, "five": {t: five.get((g["game"], t), []) for t in (g["blue"], g["red"])}}
        for g in games
    ]


def _step(games: int) -> float:
    return K * (1 + 1 / (1 + games / SETTLED))


class Ratings:
    def __init__(self) -> None:
        self.rating: dict[str, float] = defaultdict(lambda: START)
        self.player: dict[str, float] = defaultdict(float)  # from 0: added to the team's rating
        self.player_games: dict[str, int] = defaultdict(int)
        self.five: dict[str, list[str]] = {}  # the players of the team's latest game
        self.games: dict[str, int] = defaultdict(int)
        self.wins: dict[str, int] = defaultdict(int)
        self.season: int | None = None
        self.blue_wins = 0
        self.seen = 0
        self.gaps: list[float] = []  # of the games to fit on, with who won them
        self.blue_won: list[bool] = []
        self.fit = Fit()

    @classmethod
    def stored(cls, teams: list[tuple[str, float, int, int]], fit: Fit) -> Ratings:
        out = cls()
        for team, rating, games, wins in teams:
            out.rating[team], out.games[team], out.wins[team] = rating, games, wins
        out.fit = fit
        return out

    def ready(self, blue: str, red: str) -> bool:
        return min(self.games[blue], self.games[red]) >= READY

    def _mean(self, five: list[str]) -> float:
        return sum(self.player[p] for p in five) / len(five) if five else 0.0

    def strength(self, team: str) -> float:
        return self.rating[team] + self._mean(self.five.get(team, []))

    def gap(self, blue: str, red: str) -> float:
        return self.strength(blue) - self.strength(red)

    def p_blue(self, blue: str, red: str) -> float:
        return self.fit.p_blue(self.gap(blue, red))

    def side_only(self) -> float:
        return (self.blue_wins + 1) / (self.seen + 2)

    # ratings fall back toward 1500 when a new season starts, before its first game is read; a
    # game without a season (0) starts none
    def enter(self, season: int) -> None:
        if not season:
            return
        if self.season is not None and season != self.season:
            for team, value in self.rating.items():
                self.rating[team] = START + CARRY * (value - START)
            for player in self.player:
                self.player[player] *= PLAYER_CARRY
        self.season = season

    def add(self, game: dict[str, Any]) -> None:
        blue, red, blue_won = game["blue"], game["red"], game["winner"] == game["blue"]
        self.seen += 1
        self.blue_wins += blue_won
        fits = game["source"] == FIT_SOURCE
        if fits:
            self.gaps.append(self.gap(blue, red))
            self.blue_won.append(blue_won)
        missed = blue_won - _textbook(self.rating[blue] - self.rating[red])
        self.rating[blue] += _step(self.games[blue]) * missed
        self.rating[red] -= _step(self.games[red]) * missed
        five = game.get("five") or {}
        if five.get(blue) and five.get(red):
            missed = blue_won - _textbook(self._mean(five[blue]) - self._mean(five[red]))
            for team, sign in ((blue, 1), (red, -1)):
                for p in five[team]:
                    self.player[p] += sign * _step(self.player_games[p]) * missed
                    self.player_games[p] += 1
        self.five |= {t: names for t, names in five.items() if names}
        self.games[blue] += 1
        self.games[red] += 1
        self.wins[blue if blue_won else red] += 1
        if fits and len(self.gaps) >= FIT_FROM:
            self.fit.refit(self.gaps, self.blue_won)


def _textbook(gap: float) -> float:
    return 1 / (1 + math.exp(-TEXTBOOK * gap))


@dataclass(frozen=True, slots=True)
class Called:
    game: str
    source: str
    series: str
    season: int
    p_blue: float  # from the games before this one
    side_only: float  # blue's share of the games before this one
    blue_won: bool
    ready: bool  # both teams had READY games before it


def walk(results: list[dict[str, Any]]) -> Iterator[Called]:
    ratings = Ratings()
    for _, batch in groupby(results, key=lambda g: g["started_at"]):
        games = list(batch)
        ratings.enter(games[0]["season"])
        called = [
            Called(
                game=g["game"],
                source=g["source"],
                series=g["series"],
                season=g["season"],
                p_blue=ratings.p_blue(g["blue"], g["red"]),
                side_only=ratings.side_only(),
                blue_won=g["winner"] == g["blue"],
                ready=ratings.ready(g["blue"], g["red"]),
            )
            for g in games
        ]
        yield from called
        for g in games:
            ratings.add(g)


# the ratings after every game of seasons up to `season`
def rated(results: list[dict[str, Any]], season: int) -> Ratings:
    ratings = Ratings()
    for g in results:
        if g["season"] <= season:
            ratings.enter(g["season"])
            ratings.add(g)
    return ratings
