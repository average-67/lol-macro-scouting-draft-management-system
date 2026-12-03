from collections import Counter, defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import datetime

import polars as pl
from pydantic import BaseModel

from lol_draft.engine.evidence import Line, Rate, habit_line, is_habit, wilson
from lol_draft.engine.models import ChampionRate, Roster, RosterPlayer, Window
from lol_draft.engine.roster import also_played, current_roster
from lol_draft.engine.tables import Tables
from lol_draft.engine.window import (
    ban_rates,
    board_window,
    likely_counts,
    likely_label,
    window_draft,
)
from lol_draft.order import ORDER, ROLES

K_HABIT = 150  # 11 H2: expected = league + n/(n+k)·lift; the curve is flat from 100 to 200
HELD_LIFT = 0.05  # 11 H4: the same tendency in the previous event with 3+ chances
HELD_CHANCES = 3
PREVIOUS_EVENT_GAMES = 5
KEPT_CHANGED = 3  # 14-continuity: 3 or fewer of 5 kept
ROSTER_CHANGED = " — roster changed: may not carry over"
TEAM_BAN_WEIGHT = 0.2  # 11 G1 ban score
OUR_POOL_WEIGHT = 0.3
SHEET_BANS = 10
SHEET_MARKED = 5
SHEET_PICKS = 3
FIRST_PICK_SEQ = 7
BUCKET_CHAMPIONS = 8
TARGET_BANS = 5
LATE_GAME = 3  # G3+ bucket starts here
OPEN = "games when open"


class RankedChampion(BaseModel):
    champion: str
    score: float
    league: Rate  # banned in the window, all leagues
    team: Rate  # banned by the scouted team this split
    ours: float | None  # summed share of our five players' games on it
    marked: bool


class Game1Sheet(BaseModel):
    bans: list[RankedChampion]
    picks: dict[str, list[ChampionRate]]  # player -> 3 champions by role meta, own x/n
    first_picks: list[ChampionRate]


class BucketRow(BaseModel):
    champion: str
    team_g12: Rate
    team_g3: Rate
    league_g12: Rate
    league_g3: Rate


class Report(BaseModel):
    roster: Roster
    also_played: list[RosterPlayer]
    game1: Game1Sheet | None
    habits: list[Line]
    buckets: list[BucketRow]
    first_selection: list[str]
    target_bans: list[Line]
    identity: list[Line]
    blind: list[Line]


@dataclass
class TeamGame:
    """One team in one game, with what the draft left open to it."""

    game: str
    team: str
    opponent: str
    event: str
    season: int
    number: int
    red: bool
    first_pick: bool
    after_loss: bool  # lost the previous game of the series
    locked: set[str]  # picked in an earlier game of the series
    taken: dict[str, int] = field(default_factory=dict)  # champion -> seq, either team
    own: dict[tuple[str, int], set[str]] = field(default_factory=dict)  # (kind, phase) -> champions
    role_seq: dict[str, int] = field(default_factory=dict)  # role -> this team's pick seq
    picks: dict[str, str] = field(default_factory=dict)  # role -> champion

    def first_turn(self, kind: str, phase: int) -> int:
        slot = "A" if self.first_pick else "B"
        return min(s.seq for s in ORDER if (s.kind, s.phase, s.slot) == (kind, phase, slot))

    def chance(self, champion: str, kind: str, phase: int) -> bool:
        if champion in self.locked:
            return False
        seq = self.taken.get(champion)
        return seq is None or seq >= self.first_turn(kind, phase)

    def did(self, champion: str, kind: str, phase: int) -> bool:
        return champion in self.own.get((kind, phase), set())

    def present(self, champion: str) -> bool:
        return any(champion in cs for cs in self.own.values())


def team_games(t: Tables) -> list[TeamGame]:
    games = t.games.drop_nulls(["winner", "first_pick_team"]).sort("started_at", "game_number")
    winners = {(r["series"], r["game_number"]): r["winner"] for r in games.iter_rows(named=True)}
    draft = t.draft.drop_nulls("champion").sort("seq")
    by_game: dict[str, list[dict]] = defaultdict(list)
    for row in draft.iter_rows(named=True):
        by_game[row["game"]].append(row)
    picked: dict[str, set[str]] = defaultdict(set)  # series -> champions picked so far
    out = []
    for g in games.iter_rows(named=True):
        rows = by_game.get(g["game"], [])
        before = winners.get((g["series"], g["game_number"] - 1))
        for team, other in ((g["blue"], g["red"]), (g["red"], g["blue"])):
            tg = TeamGame(
                game=g["game"],
                team=team,
                opponent=other,
                event=g["event"],
                season=g["season"],
                number=g["game_number"],
                red=team == g["red"],
                first_pick=team == g["first_pick_team"],
                after_loss=before is not None and before != team,
                locked=set(picked[g["series"]]),
            )
            for r in rows:
                tg.taken.setdefault(r["champion"], r["seq"])
                if r["team"] == team:
                    tg.own.setdefault((r["kind"], r["phase"]), set()).add(r["champion"])
                    if r["kind"] == "pick" and r["role"]:
                        tg.role_seq[r["role"]] = r["seq"]
                        tg.picks[r["role"]] = r["champion"]
            out.append(tg)
        picked[g["series"]] |= {r["champion"] for r in rows if r["kind"] == "pick"}
    return out


def _rate(rows: Iterable[TeamGame], champion: str, kind: str, phase: int) -> Rate:
    chances = [r for r in rows if r.chance(champion, kind, phase)]
    x = sum(r.did(champion, kind, phase) for r in chances)
    return Rate(x=x, n=len(chances), unit=OPEN)


def _tendencies(rows: list[TeamGame], team: str) -> dict[tuple[str, str, int], tuple[Rate, Rate]]:
    """(champion, kind, phase) -> (team rate when open, league rate when open without the team)."""
    mine = [r for r in rows if r.team == team]
    league = [r for r in rows if r.team != team]
    keys = {(c, k, p) for r in mine for (k, p), cs in r.own.items() for c in cs}
    return {(c, k, p): (_rate(mine, c, k, p), _rate(league, c, k, p)) for c, k, p in sorted(keys)}


def _event_rows(rows: list[TeamGame], team: str, back: int = 0) -> list[TeamGame]:
    """All team-games of the team's latest event (back=0) or the one before with 5+ games."""
    events = []
    for r in rows:
        if r.team == team and r.event not in events:
            events.append(r.event)
    events.reverse()
    if back:
        counts = Counter(r.event for r in rows if r.team == team)
        events = [e for e in events[1:] if counts[e] >= PREVIOUS_EVENT_GAMES]
    if not events:
        return []
    return [r for r in rows if r.event == events[0]]


def _verb(kind: str) -> str:
    return "Bans" if kind == "ban" else "Picks"


def habits(rows: list[TeamGame], team: str, kept: int | None) -> list[Line]:
    now = _tendencies(_event_rows(rows, team), team)
    then = _tendencies(_event_rows(rows, team, back=1), team)
    changed = kept is not None and kept <= KEPT_CHANGED
    lines = []
    for (c, kind, phase), (rate, base) in now.items():
        if not is_habit(rate.x, rate.n):
            continue
        line = habit_line(f"{_verb(kind)} {c} in phase {phase}", rate, base)
        old = then.get((c, kind, phase))
        lifted = old is not None and old[0].n >= HELD_CHANCES and _lift(*old) >= HELD_LIFT
        line.held = None if changed else "repeats" if lifted else "new"
        if changed and kind == "ban":
            line.text += ROSTER_CHANGED
        lines.append(line)
    if not changed:
        shown = {(line.text, line.kind) for line in lines if line.kind == "habit"}
        for (c, kind, phase), (rate, base) in then.items():
            text = f"{_verb(kind)} {c} in phase {phase}"
            was = habit_line(text, rate, base)
            if was.kind == "habit" and (text, "habit") not in shown:
                current = now.get((c, kind, phase), (Rate(x=0, n=0, unit=OPEN), base))
                lines.append(
                    Line(
                        text=f"{text} (last event)",
                        rate=current[0],
                        baseline=current[1],
                        held="faded",
                    )
                )
    order = {"meta": 0, "habit": 1, "description": 2}
    return sorted(
        lines,
        key=lambda line: (
            order[line.kind],
            -(line.lift or 0),
            -wilson(line.rate.x, line.rate.n)[0],
        ),
    )


def _lift(rate: Rate, base: Rate) -> float:
    return (rate.share or 0.0) - (base.share or 0.0)


def buckets(rows: list[TeamGame], team: str) -> list[BucketRow]:
    """G1-2 against G3+ presence, when open, beside the league's; G4 and G5 join G3."""
    mine = [r for r in rows if r.team == team]
    top = Counter(c for r in mine for cs in r.own.values() for c in cs)

    def rate(group: list[TeamGame], champion: str, *, late: bool) -> Rate:
        chances = [r for r in group if (r.number >= LATE_GAME) == late and champion not in r.locked]
        return Rate(x=sum(r.present(champion) for r in chances), n=len(chances), unit=OPEN)

    return [
        BucketRow(
            champion=c,
            team_g12=rate(mine, c, late=False),
            team_g3=rate(mine, c, late=True),
            league_g12=rate(rows, c, late=False),
            league_g3=rate(rows, c, late=True),
        )
        for c, _ in top.most_common(BUCKET_CHAMPIONS)
    ]


def first_selection(rows: list[TeamGame], team: str, name: str) -> list[str]:
    losers = [r for r in rows if r.after_loss]
    mine = [r for r in losers if r.team == team]
    if not mine:
        return []
    red, first = sum(r.red for r in mine), sum(r.first_pick for r in mine)
    league_red, league_first = sum(r.red for r in losers), sum(r.first_pick for r in losers)
    n, league_n = len(mine), len(losers)
    team_text = f"As previous loser, {name} ended on red {red}/{n}, with first pick {first}/{n}"
    league_text = (
        f"League: previous losers ended on red {league_red}/{league_n}, "
        f"with first pick {league_first}/{league_n}"
    )
    return [team_text, league_text]


def target_bans(rows: list[TeamGame], team: str, opponent: str, name: str) -> list[Line]:
    """Head-to-head bans: history only, never a forecast."""
    met = [r for r in rows if r.team == team and r.opponent == opponent]
    counts = Counter(c for r in met for (k, _), cs in r.own.items() if k == "ban" for c in cs)
    return [
        Line(text=f"Banned {c} against {name}", rate=Rate(x=x, n=len(met), unit="games"))
        for c, x in counts.most_common(TARGET_BANS)
    ]


def identity(rows: list[TeamGame], team: str) -> list[Line]:
    """Most-picked champion per role this event, beside the league's pick rate: description."""
    event = _event_rows(rows, team)
    mine = [r for r in event if r.team == team]
    league = [r for r in event if r.team != team]
    out = []
    for role in ROLES:
        counts = Counter(r.picks[role] for r in mine if role in r.picks)
        if not counts:
            continue
        c, x = counts.most_common(1)[0]
        base = sum(r.picks.get(role) == c for r in league)
        out.append(
            Line(
                text=f"{role}: {c} the most picked",
                rate=Rate(x=x, n=len(mine), unit="games"),
                baseline=Rate(x=base, n=len(league), unit="games"),
            )
        )
    return out


def blind(rows: list[TeamGame], team: str) -> list[Line]:
    """Roles the team picks before the opposing laner, this event: description."""
    event = _event_rows(rows, team)
    by_game = {(r.game, r.team): r for r in event}

    def first(r: TeamGame, role: str) -> bool | None:
        other = by_game.get((r.game, r.opponent))
        if other is None or role not in r.role_seq or role not in other.role_seq:
            return None
        return r.role_seq[role] < other.role_seq[role]

    out = []
    for role in ROLES:
        mine = [f for r in event if r.team == team and (f := first(r, role)) is not None]
        league = [f for r in event if r.team != team and (f := first(r, role)) is not None]
        if mine:
            out.append(
                Line(
                    text=f"Picks {role} blind",
                    rate=Rate(x=sum(mine), n=len(mine), unit="games"),
                    baseline=Rate(x=sum(league), n=len(league), unit="games"),
                )
            )
    return out


def game1_sheet(
    t: Tables, w: Window, split: list[TeamGame], roster: Roster, ours: Roster | None
) -> Game1Sheet | None:
    """11 G1-G4: `split` is the scouted team's games this split; `ours` our roster, if known."""
    if not roster.players:
        return None
    league, games = ban_rates(t, w)
    team_bans = Counter(c for r in split for (k, _), cs in r.own.items() if k == "ban" for c in cs)
    share: dict[str, float] = defaultdict(float)
    for p in ours.players if ours else []:
        for entry in p.pool:
            share[entry.champion] += entry.rate.share or 0.0
    scores = {
        c: league.get(c, 0) / max(games, 1)
        + TEAM_BAN_WEIGHT * team_bans.get(c, 0) / max(len(split), 1)
        + OUR_POOL_WEIGHT * share.get(c, 0.0)
        for c in {*league, *team_bans}
    }
    ranked = sorted(scores, key=lambda c: (-scores[c], c))[:SHEET_BANS]
    bans = [
        RankedChampion(
            champion=c,
            score=round(scores[c], 4),
            league=Rate(x=league.get(c, 0), n=games, unit="games"),
            team=Rate(x=team_bans.get(c, 0), n=len(split), unit="games"),
            ours=round(share[c], 4) if ours else None,
            marked=i < SHEET_MARKED,
        )
        for i, c in enumerate(ranked)
    ]
    meta = likely_counts(t, w)
    picks = {}
    for p in roster.players:
        counts = meta.get(p.role or "", {})
        own = {e.champion: e.rate for e in p.pool}
        top = sorted(counts, key=lambda c: (-counts[c], c))[:SHEET_PICKS]
        picks[p.name] = [
            ChampionRate(
                champion=c,
                rate=own.get(c, Rate(x=0, n=p.games, unit="games")),
                label=likely_label(counts[c], sum(counts.values()), w),
            )
            for c in top
        ]
    firsts = Counter(
        window_draft(t, w)
        .filter(pl.col("seq") == FIRST_PICK_SEQ)
        .drop_nulls("champion")["champion"]
    )
    mine_first = Counter(
        c
        for r in split
        if r.first_pick
        for c in r.own.get(("pick", 1), set())
        if r.taken.get(c) == FIRST_PICK_SEQ
    )
    order = sorted(firsts, key=lambda c: (-firsts[c], -mine_first.get(c, 0), c))[:SHEET_PICKS]
    first_picks = [
        ChampionRate(
            champion=c,
            rate=Rate(x=firsts[c], n=w.games, unit="games"),
            label=likely_label(firsts[c], w.games, w),
        )
        for c in order
    ]
    return Game1Sheet(bans=bans, picks=picks, first_picks=first_picks)


def build_report(t: Tables, team: str, as_of: datetime, opponent: str | None = None) -> Report:
    """The scouted `team`; `opponent` is our side: its pools weigh bans, its games give targets."""
    before = t.before(as_of)
    roster = current_roster(t, team, as_of)
    rows = team_games(before)
    season = max((r.season for r in rows if r.team == team), default=None)
    season_rows = [r for r in rows if r.season == season]
    ours = current_roster(t, opponent, as_of) if opponent else None
    split = [r for r in _event_rows(rows, team) if r.team == team]
    return Report(
        roster=roster,
        also_played=also_played(t, team, as_of, roster),
        game1=game1_sheet(t, board_window(t, as_of), split, roster, ours),
        habits=habits(rows, team, roster.kept),
        buckets=buckets(season_rows, team),
        first_selection=first_selection(season_rows, team, t.name(team)),
        target_bans=target_bans(rows, team, opponent, t.name(opponent)) if opponent else [],
        identity=identity(rows, team),
        blind=blind(rows, team),
    )
