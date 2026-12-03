from collections import defaultdict
from datetime import datetime
from typing import Literal

from lol_draft.engine.evidence import Rate
from lol_draft.engine.models import StrengthLine
from lol_draft.engine.tables import Tables

CUTOFF_POINTS = 15  # 14-strength: fixed, never refitted per window or league
MIN_SEASON_GAMES = 10
type Word = Literal["close", "clear_edge"]
type Reason = Literal["too_few_games", "no_shared_league"]
WORDS: dict[Word, str] = {"close": "Close", "clear_edge": "Clear edge"}


def _own_league(league: str) -> bool:
    # a cross-conference event does not put two conferences in one league (11 S5)
    return "Cross-Conference" not in league


def word_for(gap_points: float) -> Word:
    return "clear_edge" if gap_points >= CUTOFF_POINTS else "close"


class SeasonRecords:
    """Wins and games per team and season, and the leagues each team played, fed game by game."""

    def __init__(self) -> None:
        self.record: dict[tuple[int, str], list[int]] = defaultdict(lambda: [0, 0])
        self.leagues: dict[tuple[int, str], set[str]] = defaultdict(set)

    def add(self, season: int, league: str, blue: str, red: str, winner: str) -> None:
        for team in (blue, red):
            wins_games = self.record[season, team]
            wins_games[0] += team == winner
            wins_games[1] += 1
            if _own_league(league):
                self.leagues[season, team].add(league)

    def rate(self, season: int, team: str) -> Rate:
        wins, games = self.record.get((season, team), [0, 0])
        return Rate(x=wins, n=games, unit="games")

    def call(self, season: int, a: str, b: str) -> tuple[Word | None, str | None, Reason | None]:
        """(word, favourite, reason) for a game between a and b in this season."""
        ra, rb = self.rate(season, a), self.rate(season, b)
        if min(ra.n, rb.n) < MIN_SEASON_GAMES:
            return None, None, "too_few_games"
        if not self.leagues[season, a] & self.leagues[season, b]:
            return None, None, "no_shared_league"
        gap = ((ra.share or 0.0) - (rb.share or 0.0)) * 100
        favourite = a if gap > 0 else b if gap < 0 else None
        return word_for(abs(gap)), favourite, None


def _games(t: Tables) -> list[tuple[int, str, str, str, str]]:
    rows = t.games.sort("started_at", "game_number").select(
        "season", "league", "blue", "red", "winner"
    )
    return [r for r in rows.iter_rows() if None not in r]


def strength_line(t: Tables, team: str, opponent: str, as_of: datetime) -> StrengthLine:
    seen = SeasonRecords()
    held: dict[Word, list[int]] = {"close": [0, 0], "clear_edge": [0, 0]}
    for season, league, blue, red, winner in _games(t.before(as_of)):
        word, favourite, _ = seen.call(season, blue, red)
        if word is not None and favourite is not None:
            held[word][0] += favourite == winner
            held[word][1] += 1
        seen.add(season, league, blue, red, winner)
    season = as_of.year
    records = {team: seen.rate(season, team), opponent: seen.rate(season, opponent)}
    word, favourite, reason = seen.call(season, team, opponent)
    facts = ", ".join(f"{t.name(x)} won {records[x].label}" for x in (team, opponent))
    facts += " this season"
    if word is None:
        why = (
            "fewer than 10 games this season"
            if reason == "too_few_games"
            else "records not comparable: no shared league this season"
        )
        return StrengthLine(
            word=None, reason=reason, records=records, text=f"No strength line ({why}): {facts}"
        )
    x, n = held[word]
    return StrengthLine(
        word=word,
        favourite=favourite,
        records=records,
        word_held=Rate(x=x, n=n, unit="games won by the better record"),
        text=f"{WORDS[word]}: {facts}",
    )
