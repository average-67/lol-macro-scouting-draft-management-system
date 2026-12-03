from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import datetime
from typing import Literal

import polars as pl
from pydantic import BaseModel

from lol_draft.engine.evidence import Rate
from lol_draft.engine.models import ChampionRate, Option, Roster, Window
from lol_draft.engine.roster import current_roster
from lol_draft.engine.rules import SeriesIn, SeriesState, series_state
from lol_draft.engine.tables import Tables
from lol_draft.engine.window import board_window, likely_counts, likely_label, presence

type PickOrder = Literal["weighted", "borda", "likely"]  # likely: the likely list alone (replay)

# 14-borda: weights fitted on the 2025 replay, frozen and scored on 2026
WEIGHTS: dict[str, dict[str, float]] = {
    "pick": {"comfort": 0.1, "deny": 0, "meta": 10, "counter": 40, "habit": 4, "likely": 300},
    "ban": {"deny": 0.25, "meta": 10, "protect": 10, "habit": 10, "likely": 100},
}
TOP = 6
BORDA_DEPTH = 12
COMFORT_GAMES = 3
TOP_COMFORT = 3
COUNTER_MIN = 3  # lane answers seen fewer times are noise
COUNTER_ANSWERS = 5
META_CHAMPIONS = 15
HABIT_CHAMPIONS = 15
ROLE_SHARE_MIN = 0.1  # a champion's role takes at least this share of its picks this season
LIKELY_SHOWN = 5
COLD_START_GAMES = 5
SIDES = 2


class Board(BaseModel):
    state: SeriesState
    window: Window
    rosters: dict[str, Roster]
    likely: dict[str, list[ChampionRate]]  # "team:role" -> likely picks for that open role
    options: list[Option]
    cold_start: bool
    hit_rate: Rate | None = None


@dataclass
class BoardContext:
    """Everything that depends only on the two teams and as_of: built once per game."""

    window: Window
    likely: dict[str, Counter[str]]
    presence: Counter[str]
    roles_of: dict[str, set[str]]
    answers: dict[str, list[tuple[str, int, int]]]
    habits: dict[tuple[str, str], tuple[Counter[str], int]]
    rosters: dict[str, Roster]
    season_games: dict[str, int]


def _season(t: Tables, as_of: datetime) -> pl.DataFrame:
    """Games of the latest season before as_of."""
    games = t.before(as_of).games
    if games.is_empty():
        return games
    return games.filter(pl.col("season") == games.sort("started_at")["season"][-1])


def lane_answers(t: Tables, as_of: datetime) -> dict[str, list[tuple[str, int, int]]]:
    """Per champion, the champions picked after it in the same role this season: (answer, k, n)."""
    games = _season(t, as_of).select("game")
    picks = (
        t.before(as_of)
        .draft.join(games, on="game", how="semi")
        .filter((pl.col("kind") == "pick") & pl.col("role").is_not_null())
        .sort("seq")
    )
    pairs = picks.group_by("game", "role", maintain_order=True).agg(
        pl.col("champion").first().alias("first"),
        pl.col("champion").last().alias("answer"),
        pl.len(),
    )
    pairs = pairs.filter(pl.col("len") == SIDES)  # one pick per side in the role
    out: dict[str, list[tuple[str, int, int]]] = {}
    for (champion,), rows in pairs.group_by("first"):
        counts = Counter(rows["answer"].to_list())
        out[str(champion)] = [(a, k, rows.height) for a, k in counts.most_common(COUNTER_ANSWERS)]
    return out


def champion_roles(t: Tables, as_of: datetime) -> dict[str, set[str]]:
    games = _season(t, as_of).select("game")
    picks = (
        t.before(as_of)
        .draft.join(games, on="game", how="semi")
        .filter((pl.col("kind") == "pick") & pl.col("role").is_not_null())
    )
    counts = picks.group_by("champion", "role").len()
    totals = counts.group_by("champion").agg(total=pl.col("len").sum())
    kept = counts.join(totals, on="champion").filter(
        pl.col("len") / pl.col("total") >= ROLE_SHARE_MIN
    )
    out: dict[str, set[str]] = defaultdict(set)
    for champion, role in kept.select("champion", "role").iter_rows():
        out[champion].add(role)
    return dict(out)


def team_habits(t: Tables, w: Window, team: str) -> dict[str, tuple[Counter[str], int]]:
    games = t.before(w.up_to).games.filter(
        pl.col("patch").is_in(w.patches) & ((pl.col("blue") == team) | (pl.col("red") == team))
    )
    rows = (
        t.before(w.up_to)
        .draft.join(games.select("game"), on="game", how="semi")
        .filter((pl.col("team") == team) & pl.col("champion").is_not_null())
    )
    return {
        kind: (Counter(rows.filter(pl.col("kind") == kind)["champion"].to_list()), games.height)
        for kind in ("pick", "ban")
    }


def board_context(t: Tables, teams: tuple[str, str], as_of: datetime) -> BoardContext:
    w = board_window(t, as_of)
    seen, _ = presence(t, w)
    habits: dict[tuple[str, str], tuple[Counter[str], int]] = {}
    for team in teams:
        for kind, value in team_habits(t, w, team).items():
            habits[team, kind] = value
    season = _season(t, as_of)
    played = {
        team: season.filter((pl.col("blue") == team) | (pl.col("red") == team)).height
        for team in teams
    }
    return BoardContext(
        window=w,
        likely={role: Counter(c) for role, c in likely_counts(t, w).items()},
        presence=Counter(seen),
        roles_of=champion_roles(t, as_of),
        answers=lane_answers(t, as_of),
        habits=habits,
        rosters={team: current_roster(t, team, as_of) for team in teams},
        season_games=played,
    )


def borda(weighted: list[str], likely: list[str]) -> list[str]:
    """Rank merge: each list's 1-based rank in its top 12, a missing rank counts as 12."""
    a = {c: i for i, c in enumerate(weighted[:BORDA_DEPTH], 1)}
    b = {c: i for i, c in enumerate(likely[:BORDA_DEPTH], 1)}
    names = list(dict.fromkeys([*a, *b]))
    score = {c: a.get(c, BORDA_DEPTH) + b.get(c, BORDA_DEPTH) for c in names}
    # ties go to the weighted list's order, then to the likely list's
    return sorted(
        names, key=lambda c: (score[c], a.get(c, BORDA_DEPTH + 1), b.get(c, BORDA_DEPTH + 1))
    )


@dataclass
class _Collector:
    unavailable: set[str]
    weights: dict[str, float]
    items: dict[str, Option] = field(default_factory=dict)
    weight: defaultdict[str, float] = field(default_factory=lambda: defaultdict(float))

    def add(
        self, champion: str, tag: str, reason: str, value: float, player: str | None = None
    ) -> None:
        if champion in self.unavailable:
            return
        item = self.items.setdefault(champion, Option(champion=champion, tags=[], reasons=[]))
        if tag not in item.tags:
            item.tags.append(tag)
            item.reasons.append(reason)
        if player and item.player is None:
            item.player = player
        self.weight[champion] += self.weights.get(tag, 0.0) * value

    def ranked(self) -> list[str]:
        return sorted(self.items, key=lambda c: (-self.weight[c], c))


def assign_picks(ctx: BoardContext, team: str, picks: list[str]) -> dict[str, str]:
    """Role -> champion for this game's picks: the champion's usual role among the open ones."""
    roster = ctx.rosters[team]
    open_roles = [p.role for p in roster.players if p.role]
    taken: dict[str, str] = {}
    for champion in picks:
        free = [r for r in open_roles if r not in taken]
        owners = [
            p.role
            for p in roster.players
            if p.role in free and any(e.champion == champion for e in p.pool)
        ]
        usual = [r for r in free if r in ctx.roles_of.get(champion, set())]
        role = (usual or owners or free or [None])[0]
        if role:
            taken[role] = champion
    return taken


def open_roles(ctx: BoardContext, team: str, picks: list[str]) -> list[str]:
    taken = assign_picks(ctx, team, picks)
    roles = [p.role for p in ctx.rosters[team].players if p.role]
    return [r for r in roles if r not in taken] or [
        r for r in ("top", "jungle", "mid", "bot", "support") if r not in taken
    ][: 5 - len(taken)]


def likely_list(
    ctx: BoardContext, roles: list[str], unavailable: set[str]
) -> list[tuple[str, int]]:
    total: Counter[str] = Counter()
    for role in roles:
        total.update(ctx.likely.get(role, Counter()))
    return sorted(
        ((c, n) for c, n in total.items() if c not in unavailable), key=lambda x: (-x[1], x[0])
    )


def _gone(state: SeriesState) -> set[str]:
    picked = {c for cs in state.picked_now.values() for c in cs}
    return set(state.locked) | set(state.banned_now) | picked


def _pool_tags(c: _Collector, roster: Roster, roles: list[str], tag: str) -> None:
    """Comfort picks (3+ games) of the players in the open roles, top 3 each."""
    for player in roster.players:
        if player.role not in roles:
            continue
        for e in [e for e in player.pool if e.rate.x >= COMFORT_GAMES][:TOP_COMFORT]:
            reason = (
                f"denies {player.name} ({player.role}): {e.rate.label} on it"
                if tag == "deny"
                else f"{player.name} {e.rate.label} on it"
            )
            c.add(e.champion, tag, reason, e.rate.x, player.name)


def _answer_tags(c: _Collector, ctx: BoardContext, picked: list[str], tag: str) -> None:
    for champion in picked:
        for answer, k, n in ctx.answers.get(champion, []):
            if k < COUNTER_MIN:
                continue
            reason = (
                f"answered {champion} in lane {k}/{n} times this season"
                if tag == "counter"
                else f"usual answer to our {champion}: {k}/{n} times this season"
            )
            c.add(answer, tag, reason, k / n)


def _window_tags(c: _Collector, ctx: BoardContext, team: str, kind: str) -> None:
    n = ctx.window.games
    for champion, count in ctx.presence.most_common(META_CHAMPIONS):
        reason = f"picked or banned in {likely_label(count, n, ctx.window)}"
        c.add(champion, "meta", reason, count / n)
    counts, games = ctx.habits.get((team, kind), (Counter(), 0))
    verb = "picked" if kind == "pick" else "banned"
    for champion, count in counts.most_common(HABIT_CHAMPIONS):
        reason = f"{verb} it in {count}/{games} of their games, same patches"
        c.add(champion, "habit", reason, count / games)


def _likely_tags(
    c: _Collector, ctx: BoardContext, likely: list[tuple[str, int]], whose: str
) -> None:
    total = sum(n for _, n in likely) or 1
    for champion, count in likely:
        label = likely_label(count, ctx.window.games, ctx.window)
        c.add(champion, "likely", f"likely for {whose} open roles: {label}", count / total)


def options(
    ctx: BoardContext, state: SeriesState, pick_order: PickOrder = "weighted"
) -> list[Option]:
    if state.next is None or state.next_team is None or ctx.window.games == 0:
        return []
    us = state.next_team
    them = next(t for t in ctx.rosters if t != us)
    kind = state.next.kind
    picking = kind == "pick"
    gone = _gone(state)
    ours, theirs = state.picked_now.get(us, []), state.picked_now.get(them, [])
    our_open, their_open = open_roles(ctx, us, ours), open_roles(ctx, them, theirs)
    c = _Collector(gone, WEIGHTS[kind])
    _pool_tags(c, ctx.rosters[them], their_open, "deny")
    if picking:
        _pool_tags(c, ctx.rosters[us], our_open, "comfort")
    _answer_tags(c, ctx, theirs if picking else ours, "counter" if picking else "protect")
    _window_tags(c, ctx, us, kind)
    likely = likely_list(ctx, our_open if picking else their_open, gone)
    _likely_tags(c, ctx, likely, "our" if picking else "their")
    order = c.ranked() if pick_order != "likely" else [x for x, _ in likely]
    if picking:
        # a pick has to fill a role we still have open
        order = [x for x in order if not (ctx.roles_of.get(x, set(our_open)).isdisjoint(our_open))]
        if pick_order == "borda":
            order = borda(order, [x for x, _ in likely if x in order])
    out = []
    for champion in order[:TOP]:
        item = c.items[champion]
        item.presence = Rate(x=ctx.presence.get(champion, 0), n=ctx.window.games, unit="games")
        out.append(item)
    return out


def likely_by_role(ctx: BoardContext, state: SeriesState) -> dict[str, list[ChampionRate]]:
    gone = _gone(state)
    out: dict[str, list[ChampionRate]] = {}
    n = ctx.window.games
    for team in ctx.rosters:
        for role in open_roles(ctx, team, state.picked_now.get(team, [])):
            ranked = likely_list(ctx, [role], gone)[:LIKELY_SHOWN]
            out[f"{team}:{role}"] = [
                ChampionRate(
                    champion=c,
                    rate=Rate(x=x, n=n, unit="games"),
                    label=likely_label(x, n, ctx.window),
                )
                for c, x in ranked
            ]
    return out


def build_board(
    t: Tables,
    s: SeriesIn,
    as_of: datetime,
    pick_order: PickOrder = "weighted",
    hit_rate: Rate | None = None,
) -> Board:
    state = series_state(s)
    ctx = board_context(t, s.teams, as_of)
    acting = state.next_team or s.teams[0]
    return Board(
        state=state,
        window=ctx.window,
        rosters=ctx.rosters,
        likely=likely_by_role(ctx, state) if ctx.window.games else {},
        options=options(ctx, state, pick_order),
        cold_start=ctx.season_games.get(acting, 0) < COLD_START_GAMES,
        hit_rate=hit_rate,
    )
