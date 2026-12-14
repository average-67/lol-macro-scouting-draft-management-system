from collections import Counter, defaultdict
from fractions import Fraction
from functools import cache
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Rate
from lol_draft.core.order import ranked
from lol_draft.core.part import GAME_NUMBERS
from lol_draft.dao.build_reads import results
from lol_draft.dao.run_cache import per_run
from lol_draft.schemas.enums import HeadToHeadWord, StrengthReason, StrengthWord, Unit
from lol_draft.schemas.matchup import (
    BanPair,
    EmptyPool,
    GameSide,
    HeadToHead,
    MatchupOut,
    MatchupPreview,
    Strength,
)
from lol_draft.schemas.players import PoolChampion
from lol_draft.services.draft.ledger import comfort_left
from lol_draft.services.draft_habits import TARGET_BANS, counted, first_pick, target_bans
from lol_draft.services.rows import player_rows_by, team_games

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from lol_draft.schemas.draft_habits import ChampionCount
    from lol_draft.services.rows import TeamGame

CUTOFF_POINTS = 15  # 14-strength: fixed, never refitted per window or league
MIN_SEASON_GAMES = 10
MIRROR_RANKS = 3
THIN_POOL = 1  # comfort champions: one ban, or two, empties the pool


def _own_league(league: str) -> bool:
    # a cross-conference event does not put two conferences in one league (11 S5)
    return "Cross-Conference" not in league


def word_for(gap_points: Fraction | float) -> StrengthWord:
    return StrengthWord.clear_edge if gap_points >= CUTOFF_POINTS else StrengthWord.close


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

    def rate(self, season: int, team: str) -> Rate:
        wins, games = self.record.get((season, team), [0, 0])
        return Rate(x=wins, n=games, unit=Unit.games)

    def call(
        self, season: int, a: str, b: str
    ) -> tuple[StrengthWord, str | None, StrengthReason | None]:
        ra, rb = self.rate(season, a), self.rate(season, b)
        if min(ra.n, rb.n) < MIN_SEASON_GAMES:
            return StrengthWord.none, None, StrengthReason.too_few_games
        if not self.leagues[season, a] & self.leagues[season, b]:
            return StrengthWord.none, None, StrengthReason.no_shared_league
        gap = Fraction(ra.x, ra.n) - Fraction(rb.x, rb.n)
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


# `slugs`: the two teams' GRID IDs -> their slugs, `team` first; records are keyed by slug
def strength(conn: Connection, window: str, slugs: dict[str, str]) -> Strength:
    team, opponent = slugs
    season = max((r.season for r in team_games(conn, window) if r.team == team), default=None)
    if season is None:
        return Strength(
            season=None,
            word=StrengthWord.none,
            reason=StrengthReason.too_few_games,
            records={slugs[t]: Rate(x=0, n=0, unit=Unit.games) for t in (team, opponent)},
            favourite=None,
        )
    seen = records(conn)
    word, favourite, reason = seen.call(season, team, opponent)
    return Strength(
        season=season,
        word=word,
        reason=reason,
        records={slugs[t]: seen.rate(season, t) for t in (team, opponent)},
        favourite=slugs.get(favourite or ""),
    )


def bans_aimed(rows: list[TeamGame], team: str) -> list[ChampionCount]:
    by_game = {(r.game, r.team): r for r in rows}

    def theirs(r: TeamGame) -> set[str]:
        other = by_game[r.game, r.opponent]
        return {c for (kind, _), cs in other.own.items() if kind == "ban" for c in cs}

    return counted([r for r in rows if r.team == team], theirs, TARGET_BANS)


def _bans(r: TeamGame) -> set[str]:
    return {c for (kind, _), cs in r.own.items() if kind == "ban" for c in cs}


def _rank(games: list[TeamGame]) -> list[tuple[str, int]]:
    return ranked(Counter(c for r in games for c in _bans(r)))


def mirror_bans(rows: list[TeamGame], team: str, opponent: str) -> list[BanPair]:
    by_game = {(r.game, r.team): r for r in rows}
    ours = [r for r in rows if r.team == team and r.opponent == opponent]
    mine, other = _rank(ours), _rank([by_game[r.game, opponent] for r in ours])

    def rate(x: int) -> Rate:
        return Rate(x=x, n=len(ours), unit=Unit.meetings)

    return [
        BanPair(ours=a, ours_rate=rate(xa), theirs=b, theirs_rate=rate(xb))
        for (a, xa), (b, xb) in zip(mine[:MIRROR_RANKS], other[:MIRROR_RANKS], strict=False)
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
            side=Rate(x=sum(r.red for r in mine), n=len(mine), unit=Unit.games),
            first_pick=Rate(x=sum(r.first_pick for r in mine), n=len(mine), unit=Unit.games),
        )
        for number, mine in kept.items()
    ]


def _series_won(met: list[TeamGame]) -> Rate:
    wins: dict[str, int] = defaultdict(int)
    for r in met:
        wins[r.series] += 1 if r.won else -1
    return Rate(x=sum(v > 0 for v in wins.values()), n=len(wins), unit=Unit.series)


def _sides_won(met: list[TeamGame]) -> list[Rate]:
    return [
        Rate(x=sum(r.won for r in part), n=len(part), unit=Unit.games)
        for part in ([r for r in met if not r.red], [r for r in met if r.red])
    ]


def head_to_head(rows: list[TeamGame], team: str, opponent: str) -> HeadToHead | None:
    met = [r for r in rows if r.team == team and r.opponent == opponent]
    if not met:
        return None
    theirs = [r for r in rows if r.team == opponent and r.opponent == team]
    games = Rate(x=sum(r.won for r in met), n=len(met), unit=Unit.games)
    word = HeadToHeadWord.no_clear_pattern
    if not games.thin and games.low is not None and games.high is not None:
        if games.low > 0.5:  # noqa: PLR2004
            word = HeadToHeadWord.team_ahead
        elif games.high < 0.5:  # noqa: PLR2004
            word = HeadToHeadWord.opponent_ahead
    blue, red = _sides_won(met)
    return HeadToHead(
        games=games,
        series_won=_series_won(met),
        word=word,
        blue=blue,
        red=red,
        first_pick=Rate(x=sum(r.first_pick for r in met), n=len(met), unit=Unit.games),
        by_game_number=side_by_game(met, team),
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
                games=Rate(x=played[c], n=len(theirs), unit=Unit.games),
                won=Rate(x=won[c], n=played[c], unit=Unit.games),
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
    met = sum(r.team == team and r.opponent == opponent for r in rows)
    met_twice = met > 0
    return MatchupOut(
        strength=strength(conn, window, slugs),
        preview=MatchupPreview(
            our_bans=target_bans(rows, team, opponent) if met_twice else [],
            their_bans_on_us=target_bans(rows, opponent, team) if met_twice else [],
            their_first_picks=counted([r for r in rows if r.team == opponent], first_pick),
        ),
        head_to_head=head_to_head(rows, team, opponent),
        mirror_bans=mirror_bans(rows, team, opponent) if met_twice else [],
        side_by_game=side_by_game(rows, opponent),
        bans_aimed=bans_aimed(rows, team),
        empty_pools=empty_pools(conn, window, opponent, comfort),
    )
