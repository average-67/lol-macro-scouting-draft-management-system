from datetime import datetime
from typing import Literal

import polars as pl
from pydantic import BaseModel, Field

from lol_draft.engine.tables import Tables
from lol_draft.order import ORDER, Step

SEEDED_STAGES = ("Playoffs",)
SEEDED_EVENTS = ("Promotion",)


class RuleError(ValueError):
    """A draft input that breaks the rules; `code` names the rule."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


class ActionIn(BaseModel):
    kind: Literal["pick", "ban"]
    team: str
    champion: str | None = None  # None: a missed ban


class GameIn(BaseModel):
    blue: str
    red: str
    first_pick: str  # side and pick order are two choices since 2026
    actions: list[ActionIn] = Field(default_factory=list)
    winner: str | None = None


class SeriesIn(BaseModel):
    teams: tuple[str, str]
    best_of: Literal[1, 3, 5] = 3
    game1_holder: str | None = None  # First Selection in game 1: from the rulebook, never GRID
    games: list[GameIn] = Field(default_factory=list)


class StepOut(BaseModel):
    seq: int
    kind: Literal["pick", "ban"]
    phase: int


class SeriesState(BaseModel):
    locked: list[str]  # picked in an earlier game: gone for both teams (hard Fearless)
    banned_now: list[str]
    picked_now: dict[str, list[str]]
    next: StepOut | None
    next_team: str | None
    holder: str | None  # who holds First Selection for the current or next game
    game_number: int
    wins: dict[str, int]
    over: bool


def _check_game(game: GameIn, teams: set[str], locked: set[str]) -> None:
    if {game.blue, game.red} != teams or game.first_pick not in teams:
        raise RuleError("teams", "each game is played by the series' two teams")
    if len(game.actions) > len(ORDER):
        raise RuleError("too_many_actions", "a draft has 20 steps")
    second = game.red if game.first_pick == game.blue else game.blue
    seen: set[str] = set()
    for action, step in zip(game.actions, ORDER, strict=False):
        team = game.first_pick if step.slot == "A" else second
        if action.kind != step.kind or action.team != team:
            raise RuleError("out_of_turn", f"step {step.seq} is a {step.kind} by {team}")
        champion = action.champion
        if champion is None:
            if action.kind == "pick":
                raise RuleError("empty_pick", f"step {step.seq} needs a champion")
            continue
        if champion in locked:
            raise RuleError("locked", f"{champion} was picked earlier in the series")
        if champion in seen:
            raise RuleError("taken", f"{champion} is already picked or banned in this game")
        seen.add(champion)
    if game.winner is not None and game.winner not in teams:
        raise RuleError("winner", "the winner must be one of the two teams")


def _step(step: Step) -> StepOut:
    return StepOut(seq=step.seq, kind=step.kind, phase=step.phase)


def series_state(s: SeriesIn) -> SeriesState:
    teams = set(s.teams)
    if len(teams) != len(s.teams):
        raise RuleError("teams", "a series needs two different teams")
    needed = s.best_of // 2 + 1
    wins = dict.fromkeys(s.teams, 0)
    locked: set[str] = set()
    holder = s.game1_holder
    for index, game in enumerate(s.games):
        if max(wins.values()) >= needed:
            raise RuleError("series_over", f"the series ended after game {index}")
        _check_game(game, teams, locked)
        last = index == len(s.games) - 1
        complete = len(game.actions) == len(ORDER) and game.winner is not None
        if not complete and not last:
            raise RuleError("game_incomplete", f"game {index + 1} needs 20 steps and a winner")
        if complete:
            locked |= {a.champion for a in game.actions if a.kind == "pick" and a.champion}
            wins[game.winner or ""] += 1
            loser = next(t for t in s.teams if t != game.winner)
            holder = loser  # games 2+: the previous game's loser holds First Selection
    current = s.games[-1] if s.games else None
    in_progress = current is not None and not (
        len(current.actions) == len(ORDER) and current.winner is not None
    )
    over = max(wins.values()) >= needed
    if current is None or not in_progress:
        return SeriesState(
            locked=sorted(locked),
            banned_now=[],
            picked_now={t: [] for t in s.teams},
            next=None,
            next_team=None,
            holder=None if over else holder,
            game_number=len(s.games) + (0 if over else 1),
            wins=wins,
            over=over,
        )
    actions = current.actions
    second = current.red if current.first_pick == current.blue else current.blue
    upcoming = ORDER[len(actions)] if len(actions) < len(ORDER) else None
    if len(s.games) > 1:
        previous = s.games[-2]
        holder = next(t for t in s.teams if t != previous.winner)
    else:
        holder = s.game1_holder
    return SeriesState(
        locked=sorted(locked),
        banned_now=[a.champion for a in actions if a.kind == "ban" and a.champion],
        picked_now={
            t: [a.champion for a in actions if a.kind == "pick" and a.team == t and a.champion]
            for t in s.teams
        },
        next=_step(upcoming) if upcoming else None,
        next_team=None
        if upcoming is None
        else current.first_pick
        if upcoming.slot == "A"
        else second,
        holder=holder,
        game_number=len(s.games),
        wins=wins,
        over=False,
    )


def suggest_game1_holder(
    t: Tables, teams: tuple[str, str], event: str, stage: str, as_of: datetime
) -> str | None:
    """For seeded stages, the higher seed taken as the better record in the event so far.

    Marked as a suggestion: seeds and brackets are not in the data (02 §6).
    """
    if stage not in SEEDED_STAGES and not any(e in event for e in SEEDED_EVENTS):
        return None
    rows = (
        t.before(as_of)
        .teams.join(t.games.select("game", "event"), on="game")
        .filter((pl.col("event") == event) & pl.col("team").is_in(list(teams)))
    )
    if rows.is_empty():
        return None
    record = rows.group_by("team").agg(pl.col("win").mean().alias("share"), pl.len())
    ranked = record.sort(["share", "len"], descending=True)
    top = ranked.row(0, named=True)
    if ranked.height > 1 and ranked.row(1, named=True)["share"] == top["share"]:
        return None
    return top["team"]
