from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.evidence import THIN, Evidence, Rate, wilson
from lol_draft.core.order import ranked
from lol_draft.core.part import WHOLE, Part
from lol_draft.core.rules import LIFT_GATE, SERVED, SHRINK_K, Z999
from lol_draft.core.stats import lift, share_of, shrink_mean
from lol_draft.schemas.draft_habits import (
    BanImpact,
    ChampionCount,
    ChampionRate,
    ChampionStat,
    Combo,
    HabitsOut,
    Record,
    SideChoice,
)
from lol_draft.schemas.enums import CheckKey, Held, Role, Side, Unit
from lol_draft.services import fearless
from lol_draft.services.pools import BANNED, OPEN, ban_states
from lol_draft.services.rows import TeamGame, league_rows, previous_games, team_games

if TYPE_CHECKING:
    from collections.abc import Callable

    from sqlalchemy import Connection


TARGET_BANS = 5
OPENING = 6  # champions listed for first bans and first picks


def _games(xs: list[TeamGame], test: Callable[[TeamGame], bool]) -> Rate:
    return Rate(x=sum(test(r) for r in xs), n=len(xs), unit=Unit.games)


# Tested on the real windows (task 18 review): "share fell by 0.15" alone flagged 3 of 4 changes
# that no change produces, "new" from one pick 84%. So both need the 95% Wilson ranges apart, and
# both windows 8+ games; 0.15 is the lift gate. Otherwise held.
def held(rate: Rate, before: Rate) -> Held | None:
    if before.thin or rate.thin:
        return None
    gap = (share_of(before) or 0) - (share_of(rate) or 0)
    if not before.x and rate.low is not None and before.high is not None and rate.low > before.high:
        return Held.new
    if gap >= LIFT_GATE and rate.high is not None and before.low is not None:
        return Held.faded if rate.high < before.low else Held.held
    return Held.held


def _prior(rate: Rate, then: int, before: list[TeamGame] | None) -> tuple[Rate | None, Held | None]:
    if not before:
        return None, None
    prior = Rate(x=then, n=len(before), unit=Unit.games)
    return prior, held(rate, prior)


def _of(r: TeamGame, kind: str) -> set[str]:
    return {c for (k, _), cs in r.own.items() if k == kind for c in cs}


def record(rows: list[TeamGame], team: str) -> Record:
    mine = [r for r in rows if r.team == team]
    return Record(
        games=_games(mine, lambda r: r.won),
        blue=_games([r for r in mine if not r.red], lambda r: r.won),
        red=_games([r for r in mine if r.red], lambda r: r.won),
        league_blue=_games([r for r in league_rows(rows, team) if not r.red], lambda r: r.won),
    )


def starts(mine: list[TeamGame], league: list[TeamGame]) -> list[Combo]:
    def combo(xs: list[TeamGame], *, red: bool, first: bool) -> Rate:
        return _games(xs, lambda r: r.red == red and r.first_pick == first)

    def won(xs: list[TeamGame], *, red: bool, first: bool) -> Rate:
        return _games([r for r in xs if r.red == red and r.first_pick == first], lambda r: r.won)

    return [
        Combo(
            evidence=Evidence.history,
            side=Side.red if red else Side.blue,
            first_pick=first,
            rate=combo(mine, red=red, first=first),
            league=combo(league, red=red, first=first),
            won=won(mine, red=red, first=first),
            league_won=won(league, red=red, first=first),
        )
        for red in (False, True)
        for first in (True, False)
    ]


def side_choice(rows: list[TeamGame], team: str, *, won: bool) -> SideChoice | None:
    after = [r for r in rows if (r.after_win if won else r.after_loss)]
    mine = [r for r in after if r.team == team]
    if not mine:
        return None
    after = league_rows(after, team)
    return SideChoice(
        evidence=SERVED[CheckKey.after_win_red] if won else Evidence.history,
        test=CheckKey.after_win_red if won else None,
        red=_games(mine, lambda r: r.red),
        first_pick=_games(mine, lambda r: r.first_pick),
        league_red=_games(after, lambda r: r.red),
        league_first_pick=_games(after, lambda r: r.first_pick),
        combos=starts(mine, after),
    )


# Rival lookups need both teams even when `rows` is a one-side cut. Each champion's counts come
# from one pass over the team's games (a champion is in a set of a game once), not one pass per
# champion.
def _impact(
    mine: list[TeamGame], states: dict[tuple[str, str], dict[str, str]], champion: str
) -> BanImpact | None:
    arms: dict[str, list[TeamGame]] = {BANNED: [], OPEN: []}
    for r in mine:
        if state := states.get((r.game, r.team), {}).get(champion):
            arms[state].append(r)
    if not any(arms.values()):
        return None
    return BanImpact(
        evidence=SERVED[CheckKey.ban_impact],
        test=CheckKey.ban_impact,
        banned=_games(arms[BANNED], lambda r: r.won),
        open=_games(arms[OPEN], lambda r: r.won),
    )


def _shrunk(rate: Rate, base: Rate) -> float:
    own = rate.x / rate.n if rate.n else 0.0
    return round(shrink_mean(own, rate.n, base.x / base.n if base.n else 0.0, SHRINK_K), 4)


def champions(
    rows: list[TeamGame],
    team: str,
    everyone: list[TeamGame],
    before: list[TeamGame] | None = None,
    states: dict[tuple[str, str], dict[str, str]] | None = None,
) -> list[ChampionStat]:
    mine = [r for r in rows if r.team == team]
    then = Counter(c for r in before or [] for c in _of(r, "pick"))
    by_game = {(r.game, r.team): r for r in everyone}
    rival = {r.game: by_game.get((r.game, r.opponent)) for r in mine}
    against = {g: _of(o, "ban") if o else set() for g, o in rival.items()}
    against_pick = {g: _of(o, "pick") if o else set() for g, o in rival.items()}
    picks = {r.game: _of(r, "pick") for r in mine}
    bans = {r.game: _of(r, "ban") for r in mine}
    others = league_rows(rows, team)
    league = Counter(c for r in others for c in _of(r, "pick"))
    seen = Counter(c for r in mine for c in picks[r.game] | bans[r.game] | against_pick[r.game])
    picked_in: dict[str, list[TeamGame]] = defaultdict(list)
    banned: Counter[str] = Counter()
    banned_against: Counter[str] = Counter()
    picked_against: Counter[str] = Counter()
    for r in mine:
        for c in picks[r.game]:
            picked_in[c].append(r)
        banned.update(bans[r.game])
        banned_against.update(against[r.game])
        picked_against.update(against_pick[r.game])
    games = len({r.game for r in others})
    out = []
    for c, _ in ranked(seen):
        picked = picked_in[c]
        rate = Rate(x=len(picked), n=len(mine), unit=Unit.games)
        base = Rate(x=league[c], n=len(others), unit=Unit.teamgames).with_game_samples(games)
        prior, verdict = _prior(rate, then[c], before)
        out.append(
            ChampionStat(
                champion=c,
                picked=rate,
                previous=prior,
                held=verdict,
                league=base,
                lift=lift(rate, base),
                shrunk=_shrunk(rate, base),
                won=Rate(x=sum(r.won for r in picked), n=len(picked), unit=Unit.games),
                ban_impact=_impact(mine, states or {}, c),
                banned=Rate(x=banned[c], n=len(mine), unit=Unit.games),
                banned_against=Rate(x=banned_against[c], n=len(mine), unit=Unit.games),
                picked_against=Rate(x=picked_against[c], n=len(mine), unit=Unit.games),
                played_by=dict(ranked(Counter(r.player_of[c] for r in picked if c in r.player_of))),
                roles={
                    Role(k): v
                    for k, v in ranked(
                        Counter(role for r in picked for role, x in r.picks.items() if x == c)
                    )
                },
            )
        )
    # furthest from the league first (the shrunk share, so few games do not lead): a team scouting
    # itself reads its biggest departures on top
    return sorted(out, key=lambda c: -abs(c.shrunk - c.league.x / (c.league.n or 1)))


# Tested on the real windows: lift 0.15 and 8 games alone gave 0.35 "specials" per league-average
# team-season (0.76 real, 46% chance); the 99.9% Wilson low above the league share cuts that to
# 0.08 (0.39 real, 20%), as about 100 champions per team are tested at once
def special(picked: Rate, league: Rate, lift_: float) -> bool:
    low = wilson(picked.x, picked.n, Z999)[0]
    return (
        picked.n >= THIN
        and lift_ >= LIFT_GATE
        and low is not None
        and low > (share_of(league) or 0)
    )


def specials(stats: list[ChampionStat]) -> list[ChampionRate]:
    picks = [c for c in stats if special(c.picked, c.league, c.lift)]
    return [
        ChampionRate(
            evidence=Evidence.history,
            champion=c.champion,
            picked=c.picked,
            league=c.league,
            lift=c.lift,
        )
        for c in sorted(picks, key=lambda c: (-c.lift, c.champion))
    ]


def counted(
    mine: list[TeamGame],
    choose: Callable[[TeamGame], set[str]],
    k: int = OPENING,
    before: list[TeamGame] | None = None,
) -> list[ChampionCount]:
    counts = Counter(c for r in mine for c in choose(r))
    then = Counter(c for r in before or [] for c in choose(r))
    out = []
    for c, x in ranked(counts, k):
        rate = Rate(x=x, n=len(mine), unit=Unit.games)
        prior, verdict = _prior(rate, then[c], before)
        out.append(ChampionCount(champion=c, rate=rate, previous=prior, held=verdict))
    return out


def first_pick(r: TeamGame) -> set[str]:
    order = r.order.get("pick", [])
    return {order[0]} if order and order[0] is not None else set()


# Rival lookups need the whole window even when `part` selects one side.
def build(conn: Connection, team: str, window: str, part: Part = WHOLE) -> HabitsOut:
    everyone = team_games(conn, window)
    rows = part.of(everyone)
    mine = [r for r in rows if r.team == team]
    before = part.of(previous_games(conn, team, window))
    stats = champions(rows, team, everyone, before, ban_states(conn))
    return HabitsOut(
        games=len(mine),
        record=record(rows, team),
        champions=stats,
        specials=specials(stats),
        first_bans=counted(mine, lambda r: r.own.get(("ban", 1), set()), before=before),
        first_picks=counted(mine, first_pick, before=before),
        starts=starts(mine, league_rows(rows, team)),
        after_loss=side_choice(rows, team, won=False),
        after_win=side_choice(rows, team, won=True),
        fearless=fearless.build(conn, team, window) if part == WHOLE else None,
    )
