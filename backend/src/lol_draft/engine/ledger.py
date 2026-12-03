from collections import Counter
from datetime import datetime

import polars as pl
from pydantic import BaseModel

from lol_draft.engine.counters import LaneCounter, lane_counters, main_role
from lol_draft.engine.evidence import Rate
from lol_draft.engine.roster import current_roster
from lol_draft.engine.rules import GameIn, SeriesIn, SeriesState, series_state
from lol_draft.engine.tables import Tables
from lol_draft.order import ORDER

COMFORT_GAMES = 3
STREAK_GAMES = 2
GAME_TWO = 2
# 14-shortage: the one games-2+ sentence; no win claim for games 3+
GAMES2_NOTE = (
    "In games 2+, the side with fewer uncovered slots won 277/458 (60%), "
    "about 4 points more than form predicts."
)
# 11 F2: dropped two-game ban streaks, players with 20+ earlier league games (2025-26)
STREAK_BASELINE = (
    "80% of 728 vs 67% for champions this contested; the extra is picks by either team"
)
# 11 F5: picks new on stage before games 3-5 by comfort picks left (2025-26, players 10+ games)
COMFORT_BANDS = {0: (190, 446), 1: (176, 569), 5: (122, 1059)}
FORECAST_NOTE = (
    "Counting one comfort pick used per game missed by 0.64 picks on average "
    "(2,000 player-games, 2026)."
)
# 11-fearless §1: picks new to the player by game number (2025-26, players 10+ games)
STAGE_RATES = {1: (736, 5638), 2: (723, 4793), 3: (526, 2683), 4: (175, 731), 5: (90, 291)}
NEW_UNIT = "picks new on stage"


class ComfortLeft(BaseModel):
    player: str
    champions: list[str]  # comfort champions still open
    left: int
    band: Rate | None  # league band for this count, where 11 F5 measured one
    text: str


class Coverage(BaseModel):
    filled: int
    total: int
    short: list[str]


class StreakEnded(BaseModel):
    team: str
    champion: str
    text: str
    baseline: str


class StageSummary(BaseModel):
    team: str
    game_number: int
    expected: int
    picks: int
    new: list[str]
    league: Rate
    text: str


class AnswersLeft(BaseModel):
    team: str
    champion: str
    role: str | None
    gone: list[LaneCounter]
    open: list[LaneCounter]
    text: str


class Ledger(BaseModel):
    burned: list[str]
    comfort_left: dict[str, list[ComfortLeft]]
    coverage: dict[str, Coverage]
    streak_ended: list[StreakEnded]
    new_on_stage: list[StageSummary]
    answers_left: list[AnswersLeft]
    note_games2: str | None
    comfort_note: str = FORECAST_NOTE


def cover(pools: dict[str, set[str]], games_left: int) -> Coverage:
    """Kuhn matching of player x remaining-game slots to open comfort champions, each once."""
    players = sorted(pools)
    slots = [p for _ in range(games_left) for p in players]
    owner: dict[str, int] = {}

    def place(slot: int, seen: set[str]) -> bool:
        for champion in sorted(pools[slots[slot]]):
            if champion in seen:
                continue
            seen.add(champion)
            if champion not in owner or place(owner[champion], seen):
                owner[champion] = slot
                return True
        return False

    filled = sum(place(i, set()) for i in range(len(slots)))
    used = Counter(slots[i] for i in owner.values())
    short = [p for p in players if used[p] < games_left]
    return Coverage(filled=filled, total=len(slots), short=short)


def _complete(g: GameIn) -> bool:
    return len(g.actions) == len(ORDER) and g.winner is not None


def _band(left: int) -> Rate | None:
    key = min(left, max(COMFORT_BANDS))
    if key not in COMFORT_BANDS:
        return None
    x, n = COMFORT_BANDS[key]
    return Rate(x=x, n=n, unit=NEW_UNIT)


def _comfort_text(left: int, band: Rate | None) -> str:
    count = "5+" if left >= max(COMFORT_BANDS) else str(left)
    head = f"{count} comfort pick{'' if left == 1 else 's'} left"
    if left == 0:
        head += " (often players with no comfort pool)"
    return head if band is None else f"{head}: {band.label} in games 3-5"


def _comfort(t: Tables, team: str, as_of: datetime) -> dict[str, list[str]]:
    """Per roster player, champions with 3+ games in the team's latest league-season."""
    before = t.before(as_of)
    rows = before.players.join(before.games.select("game", "league", "season"), on="game")
    latest = rows.filter(pl.col("team") == team).sort("started_at")
    if latest.is_empty():
        return {}
    league, season = latest.row(-1, named=True)["league"], latest.row(-1, named=True)["season"]
    names = [p.name for p in current_roster(t, team, as_of).players]
    counts = (
        rows.filter(
            pl.col("name").is_in(names)
            & (pl.col("league") == league)
            & (pl.col("season") == season)
        )
        .drop_nulls("champion")
        .group_by("name", "champion")
        .len()
        .filter(pl.col("len") >= COMFORT_GAMES)
        .sort("name", "champion")
    )
    out: dict[str, list[str]] = {n: [] for n in names}
    for name, champion, _ in counts.iter_rows():
        out[name].append(champion)
    return out


def _comfort_left(comfort: dict[str, list[str]], burned: set[str]) -> list[ComfortLeft]:
    out = []
    for player, champions in comfort.items():
        open_ = [c for c in champions if c not in burned]
        band = _band(len(open_))
        out.append(
            ComfortLeft(
                player=player,
                champions=open_,
                left=len(open_),
                band=band,
                text=_comfort_text(len(open_), band),
            )
        )
    return out


def _streaks(s: SeriesIn, done: list[GameIn], state: SeriesState) -> list[StreakEnded]:
    if len(done) < STREAK_GAMES or state.over:
        return []
    out = []
    for team in s.teams:
        bans = [
            {a.champion for a in g.actions if a.kind == "ban" and a.team == team and a.champion}
            for g in done[-STREAK_GAMES:]
        ]
        kept = set.intersection(*bans) - set(state.locked) - set(state.banned_now)
        out += [
            StreakEnded(
                team=team,
                champion=c,
                text=f"{c}: banned by this team in each of the last 2 games, open now",
                baseline=STREAK_BASELINE,
            )
            for c in sorted(kept)
        ]
    return out


def _played(t: Tables, as_of: datetime, team: str) -> set[str]:
    names = [p.name for p in current_roster(t, team, as_of).players]
    rows = t.before(as_of).players.filter(pl.col("name").is_in(names)).drop_nulls("champion")
    return set(rows["champion"].to_list())


def _new_on_stage(
    t: Tables, s: SeriesIn, done: list[GameIn], as_of: datetime
) -> list[StageSummary]:
    played = {team: _played(t, as_of, team) for team in s.teams}
    out = []
    for number, g in enumerate(done, start=1):
        x, n = STAGE_RATES[min(number, max(STAGE_RATES))]
        league = Rate(x=x, n=n, unit=NEW_UNIT)
        for team in s.teams:
            picks = [a.champion for a in g.actions if a.kind == "pick" and a.team == team]
            new = [c for c in picks if c and c not in played[team]]
            expected = len(picks) - len(new)
            text = f"Game {number}: {expected} of {len(picks)} expected"
            if new:
                text += f", {len(new)} new on stage ({', '.join(new)})"
            text += f"; league in game {number}: {league.label}"
            out.append(
                StageSummary(
                    team=team,
                    game_number=number,
                    expected=expected,
                    picks=len(picks),
                    new=new,
                    league=league,
                    text=text,
                )
            )
    return out


def _answers(t: Tables, current: GameIn, state: SeriesState, as_of: datetime) -> list[AnswersLeft]:
    unavailable = {*state.locked, *state.banned_now}
    unavailable |= {c for picks in state.picked_now.values() for c in picks}
    out = []
    for action in current.actions:
        if action.kind != "pick" or action.champion is None:
            continue
        champion = action.champion
        role = main_role(t, as_of, champion)
        counters = [] if role is None else lane_counters(t, as_of, role, champion)
        gone = [c for c in counters if c.champion in unavailable]
        open_ = [c for c in counters if c.champion not in unavailable]
        if not counters:
            text = f"{champion}: No known counter (too few games)"
        else:
            still = ", ".join(
                f"{c.champion} ({champion} behind at 15 in {c.behind.label})" for c in open_
            )
            text = (
                f"Known lane counters for {champion} ({role}): {len(gone)} of {len(counters)} "
                f"gone this series. Still open: {still or 'none'}."
            )
        out.append(
            AnswersLeft(
                team=action.team, champion=champion, role=role, gone=gone, open=open_, text=text
            )
        )
    return out


def build_ledger(t: Tables, s: SeriesIn, as_of: datetime) -> Ledger:
    state = series_state(s)
    done = [g for g in s.games if _complete(g)]
    current = s.games[-1] if s.games and not _complete(s.games[-1]) else None
    burned = set(state.locked)
    comfort = {team: _comfort(t, team, as_of) for team in s.teams}
    games_left = 0 if state.over else s.best_of - len(done)
    return Ledger(
        burned=state.locked,
        comfort_left={team: _comfort_left(c, burned) for team, c in comfort.items()},
        coverage={
            team: cover({p: set(cs) - burned for p, cs in c.items()}, games_left)
            for team, c in comfort.items()
        },
        streak_ended=_streaks(s, done, state),
        new_on_stage=_new_on_stage(t, s, done, as_of),
        answers_left=[] if current is None else _answers(t, current, state, as_of),
        note_games2=GAMES2_NOTE if state.game_number == GAME_TWO and not state.over else None,
    )
