import math
from bisect import bisect
from collections import defaultdict
from dataclasses import dataclass
from itertools import groupby, pairwise
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from collections.abc import Iterable, Iterator, Mapping, Sequence

# Elo over game results, read before it is updated, so a game is never in its own rating. The
# step and the carry are fixed model settings (set on the 2025 games, 2026 stays held out); the
# scale of the rating gap and the blue-side advantage are fitted by logistic regression on the
# games before the one scored, never on it.
START = 1500.0
K = 32.0  # rating points a game moves
CARRY = 0.25  # the share of its distance from 1500 a rating keeps into the next season
READY = 10  # games a team needs before its rating is read
FIT_FROM = 100  # games before the scale and the side are fitted; until then the textbook scale
TEXTBOOK = math.log(10) / 400
SINGULAR = 1e-12  # a fit with no spread in the gaps is left as it was
NEWTON = 3  # steps per refit, from the last fit
BANDS = (0.3, 0.4, 0.5, 0.6, 0.7)  # the cuts of the win-chance bands


CUTS = (0.0, *BANDS, 1.0)
BAND_KEYS = [f"{round(a * 100)}_{round(b * 100)}" for a, b in pairwise(CUTS)]


def band_of(p: float) -> str:
    return BAND_KEYS[bisect(BANDS, p)]


K_CHAMPION = 67  # pseudo-games at 50% on a champion's win rate


# a champion's shrunk win rate from [wins, games]; the sum over a draft's picks
def draft_strength(champ: Mapping[str, Sequence[int]], drafted: Iterable[str]) -> float:
    total = 0.0
    for c in drafted:
        wins, games = champ.get(c, (0, 0))
        total += (wins + K_CHAMPION / 2) / (games + K_CHAMPION)
    return total


# the rating-and-side chance of blue, moved by the gap of the two drafts' strengths (win_draft)
def draft_chance(p_blue: float, weight: float, gap: float) -> float:
    return 1 / (1 + math.exp(-(math.log(p_blue / (1 - p_blue)) + weight * gap)))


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


class Ratings:
    def __init__(self) -> None:
        self.rating: dict[str, float] = defaultdict(lambda: START)
        self.games: dict[str, int] = defaultdict(int)
        self.wins: dict[str, int] = defaultdict(int)
        self.season: int | None = None
        self.gaps: list[float] = []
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

    def gap(self, blue: str, red: str) -> float:
        return self.rating[blue] - self.rating[red]

    def p_blue(self, blue: str, red: str) -> float:
        return self.fit.p_blue(self.gap(blue, red))

    def side_only(self) -> float:
        return (sum(self.blue_won) + 1) / (len(self.blue_won) + 2)

    # ratings fall back toward 1500 when a new season starts, before its first game is read; a
    # game without a season (0) starts none
    def enter(self, season: int) -> None:
        if not season:
            return
        if self.season is not None and season != self.season:
            for team, value in self.rating.items():
                self.rating[team] = START + CARRY * (value - START)
        self.season = season

    def add(self, blue: str, red: str, *, blue_won: bool) -> None:
        gap = self.gap(blue, red)
        self.gaps.append(gap)
        self.blue_won.append(blue_won)
        move = K * (blue_won - 1 / (1 + math.exp(-TEXTBOOK * gap)))
        self.rating[blue] += move
        self.rating[red] -= move
        self.games[blue] += 1
        self.games[red] += 1
        self.wins[blue if blue_won else red] += 1
        if len(self.gaps) >= FIT_FROM:
            self.fit.refit(self.gaps, self.blue_won)


@dataclass(frozen=True, slots=True)
class Called:
    game: str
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
            ratings.add(g["blue"], g["red"], blue_won=g["winner"] == g["blue"])


# the ratings after every game of seasons up to `season`
def rated(results: list[dict[str, Any]], season: int) -> Ratings:
    ratings = Ratings()
    for g in results:
        if g["season"] <= season:
            ratings.enter(g["season"])
            ratings.add(g["blue"], g["red"], blue_won=g["winner"] == g["blue"])
    return ratings
