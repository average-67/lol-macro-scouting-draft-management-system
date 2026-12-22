from collections import Counter, defaultdict
from fractions import Fraction
from functools import cache
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Share
from lol_draft.core.order import ranked
from lol_draft.core.part import GAME_NUMBERS
from lol_draft.core.rating import Ratings, rated
from lol_draft.dao.build_reads.results import results
from lol_draft.dao.run_cache import per_run
from lol_draft.schemas.common import Suggestion
from lol_draft.schemas.enums import (
    StrengthReason,
    StrengthWord,
    SuggestionAction,
    WhyCode,
)
from lol_draft.schemas.matchup import (
    EmptyPool,
    GameSide,
    HeadToHead,
    MatchupOut,
    PlayerBans,
    SeasonStrength,
    WinEstimate,
)
from lol_draft.schemas.players import PoolChampion
from lol_draft.services.counters import ban_rate
from lol_draft.services.draft.ledger import comfort_left
from lol_draft.services.draft_habits import TARGET_BANS, counted
from lol_draft.services.rating import estimate
from lol_draft.services.rows import player_rows_by, team_games

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from lol_draft.services.rows import TeamGame

CUTOFF_POINTS = 15  # 14-strength: fixed, never refitted per window or league
MIN_SEASON_GAMES = 10
MIN_MEETINGS = 2  # bans against an opponent are listed from two meetings
THIN_POOL = 1  # comfort champions: one ban, or two, empties the pool


def _own_league(league: str) -> bool:
    # a cross-conference event does not put two conferences in one league
    return "Cross-Conference" not in league


def word_for(gap_points: Fraction | float) -> StrengthWord:
    return StrengthWord.edge if gap_points >= CUTOFF_POINTS else StrengthWord.close


class SeasonRecords:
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

    def rate(self, season: int, team: str) -> Share:
        wins, games = self.record.get((season, team), [0, 0])
        return Share(count=wins, total=games)

    def call(
        self, season: int, a: str, b: str
    ) -> tuple[StrengthWord, str | None, StrengthReason | None]:
        ra, rb = self.rate(season, a), self.rate(season, b)
        if min(ra.total, rb.total) < MIN_SEASON_GAMES:
            return StrengthWord.none, None, StrengthReason.too_few_games
        if not self.leagues[season, a] & self.leagues[season, b]:
            return StrengthWord.none, None, StrengthReason.no_shared_league
        gap = Fraction(ra.count, ra.total) - Fraction(rb.count, rb.total)
        favourite = a if gap > 0 else b if gap < 0 else None
        return word_for(abs(gap) * 100), favourite, None


# Cached per connection like services/rows.py, and cleared with it.
@per_run
@cache
def records(conn: Connection) -> SeasonRecords:
    out = SeasonRecords()
    for g in results(conn):
        out.add(g["season"], g["league"], g["blue"], g["red"], g["winner"])
    return out


def _latest_season(conn: Connection, team: str, window: str) -> int | None:
    mine = (r.season for r in team_games(conn, window) if r.team == team)
    return max((s for s in mine if s), default=None)


# `slugs`: the two teams' GRID IDs -> their slugs, `team` first; records are keyed by slug
def strength(conn: Connection, window: str, slugs: dict[str, str]) -> SeasonStrength:
    team, opponent = slugs
    season = _latest_season(conn, team, window)
    if season is None:
        return SeasonStrength(
            season=None,
            word=StrengthWord.none,
            reason=StrengthReason.too_few_games,
            records={slugs[t]: Share(count=0, total=0) for t in (team, opponent)},
            favourite=None,
        )
    seen = records(conn)
    word, favourite, reason = seen.call(season, team, opponent)
    return SeasonStrength(
        season=season,
        word=word,
        reason=reason,
        records={slugs[t]: seen.rate(season, t) for t in (team, opponent)},
        favourite=slugs.get(favourite or ""),
    )


@per_run
@cache
def ratings(conn: Connection, season: int) -> Ratings:
    return rated(results(conn), season)


# `team`'s chance on either side from the ratings after its latest season in the window
def win_estimate(conn: Connection, window: str, slugs: dict[str, str]) -> WinEstimate | None:
    team, opponent = slugs
    season = _latest_season(conn, team, window)
    return None if season is None else estimate(ratings(conn, season), team, opponent, slugs)


def _bans(r: TeamGame) -> set[str]:
    return {c for (kind, _), cs in r.own.items() if kind == "ban" for c in cs}


# `team`'s most frequent bans against `opponent`, beside its bans against every other team
def bans_against(rows: list[TeamGame], team: str, opponent: str) -> list[Suggestion]:
    mine = [r for r in rows if r.team == team]
    met = [r for r in mine if r.opponent == opponent]
    others = [r for r in mine if r.opponent != opponent]
    taken: dict[str, list[TeamGame]] = defaultdict(list)
    for r in met:
        for c in _bans(r):
            taken[c].append(r)
    return [
        Suggestion(
            subject=c,
            action=SuggestionAction.ban,
            why=WhyCode.banned_against_opponent,
            rate=ban_rate(taken[c], len(met)),
            elsewhere=Share(count=sum(c in _bans(r) for r in others), total=len(others)),
        )
        for c, _ in ranked(Counter({c: len(g) for c, g in taken.items()}), TARGET_BANS)
    ]


# per opponent player: the meetings where `team` banned a champion of his comfort pool
def bans_on_player(
    rows: list[TeamGame], team: str, opponent: str, comfort: dict[str, list[str]]
) -> list[PlayerBans]:
    met = [r for r in rows if r.team == team and r.opponent == opponent]
    if len(met) < MIN_MEETINGS:
        return []
    return [
        PlayerBans(
            player=player,
            count=sum(bool(_bans(r) & set(pool)) for r in met),
            total=len(met),
        )
        for player, pool in comfort.items()
    ]


def side_by_game(rows: list[TeamGame], team: str) -> list[GameSide]:
    groups = {
        number: [r for r in rows if r.team == team and r.number == number]
        for number in GAME_NUMBERS
    }
    kept = {number: mine for number, mine in groups.items() if mine}
    return [
        GameSide(
            game_number=number,
            side=Share(count=sum(r.red for r in mine), total=len(mine)),
            first_pick=Share(count=sum(r.first_pick for r in mine), total=len(mine)),
        )
        for number, mine in kept.items()
    ]


def _series_won(met: list[TeamGame]) -> Share:
    wins: dict[str, int] = defaultdict(int)
    for r in met:
        wins[r.series] += 1 if r.won else -1
    return Share(count=sum(v > 0 for v in wins.values()), total=len(wins))


def _sides_won(met: list[TeamGame]) -> list[Share]:
    return [
        Share(count=sum(r.won for r in part), total=len(part))
        for part in ([r for r in met if not r.red], [r for r in met if r.red])
    ]


def head_to_head(rows: list[TeamGame], team: str, opponent: str) -> HeadToHead | None:
    met = [r for r in rows if r.team == team and r.opponent == opponent]
    if not met:
        return None
    theirs = [r for r in rows if r.team == opponent and r.opponent == team]
    games = Share(count=sum(r.won for r in met), total=len(met))
    blue, red = _sides_won(met)
    return HeadToHead(
        games=games,
        series_won=_series_won(met),
        blue=blue,
        red=red,
        first_pick=Share(count=sum(r.first_pick for r in met), total=len(met)),
        our_picks=counted(met, lambda r: set(r.picks.values()), TARGET_BANS + 1),
        their_picks=counted(theirs, lambda r: set(r.picks.values()), TARGET_BANS + 1),
    )


def empty_pools(
    conn: Connection, window: str, opponent: str, comfort: dict[str, list[str]]
) -> list[EmptyPool]:
    mine = player_rows_by(conn, window, "team").get(opponent, [])
    out = []
    for p in comfort_left(comfort, set()):
        if p.left > THIN_POOL:
            continue
        theirs = [r for r in mine if r["name"] == p.player]
        played = Counter(r["champion"] for r in theirs)
        won = Counter(r["champion"] for r in theirs if r["win"])
        pool = [
            PoolChampion(
                champion=c,
                games=Share(count=played[c], total=len(theirs)),
                won=Share(count=won[c], total=played[c]),
            )
            for c, _ in ranked(Counter({c: played[c] for c in comfort[p.player] if played[c]}))
        ]
        out.append(EmptyPool(**p.model_dump(), pool=pool))
    return out


# `slugs`: the two teams' GRID IDs -> their slugs, `team` first; `comfort`: the opponent's current
# players -> their comfort champions, top to support
def build(
    conn: Connection, window: str, slugs: dict[str, str], comfort: dict[str, list[str]]
) -> MatchupOut:
    team, opponent = slugs
    rows = team_games(conn, window)
    met = any(r.team == team and r.opponent == opponent for r in rows)
    return MatchupOut(
        strength=strength(conn, window, slugs),
        win=win_estimate(conn, window, slugs),
        our_bans=bans_against(rows, team, opponent) if met else [],
        their_bans=bans_against(rows, opponent, team) if met else [],
        head_to_head=head_to_head(rows, team, opponent),
        bans_on_player=bans_on_player(rows, team, opponent, comfort),
        side_by_game=side_by_game(rows, opponent),
        empty_pools=empty_pools(conn, window, opponent, comfort),
    )
