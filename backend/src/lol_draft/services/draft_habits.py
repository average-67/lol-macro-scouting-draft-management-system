from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import THIN, Evidence, Rate, wilson
from lol_draft.core.floor import one_game
from lol_draft.core.order import ranked
from lol_draft.core.part import WHOLE, Part
from lol_draft.core.rules import LIFT_GATE, Z999
from lol_draft.core.stats import share_of
from lol_draft.schemas.draft_habits import (
    Blind,
    ChampionCount,
    ChampionRate,
    ChampionStat,
    Combo,
    DraftHabitsOut,
    Record,
    RoleOrder,
    SideChoice,
    Slot,
    TargetBan,
)
from lol_draft.schemas.enums import DraftKind, Held, Role, Side, Unit
from lol_draft.services.rows import TeamGame, previous_games, team_games

if TYPE_CHECKING:
    from collections.abc import Callable

    from sqlalchemy import Connection

BAN_PHASE_MIN = 15  # 20-U U1: no phase-1 share below 15 bans
TARGET_BANS = 5
OPENING = 6  # champions listed for first bans and first picks
KINDS = (DraftKind.ban, DraftKind.pick)


def _games(xs: list[TeamGame], test: Callable[[TeamGame], bool]) -> Rate:
    return Rate(x=sum(test(r) for r in xs), n=len(xs), unit=Unit.games)


def lift(rate: Rate, league: Rate) -> float:
    return round((share_of(rate) or 0.0) - (share_of(league) or 0.0), 4)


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
        league_blue=_games([r for r in rows if not r.red], lambda r: r.won),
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
    return SideChoice(
        red=_games(mine, lambda r: r.red),
        first_pick=_games(mine, lambda r: r.first_pick),
        league_red=_games(after, lambda r: r.red),
        league_first_pick=_games(after, lambda r: r.first_pick),
        combos=starts(mine, after),
    )


# head-to-head bans: history only, never a forecast
def target_bans(rows: list[TeamGame], team: str, opponent: str) -> list[TargetBan]:
    mine = [r for r in rows if r.team == team]
    met = [r for r in mine if r.opponent == opponent]
    others = [r for r in mine if r.opponent != opponent]
    counts = Counter(c for r in met for c in _of(r, "ban"))
    return [
        TargetBan(
            evidence=Evidence.history,
            champion=c,
            rate=Rate(x=x, n=len(met), unit=Unit.games),
            others=_games(others, lambda r, c=c: c in _of(r, "ban")),
        )
        for c, x in ranked(counts, TARGET_BANS)
    ]


# None when unknown; `everyone` must hold both teams of every game it looks up
def _blind_first(everyone: list[TeamGame]) -> Callable[[TeamGame, str], bool | None]:
    by_game = {(r.game, r.team): r for r in everyone}

    def first(r: TeamGame, role: str) -> bool | None:
        other = by_game.get((r.game, r.opponent))
        if other is None or role not in r.role_seq or role not in other.role_seq:
            return None
        return r.role_seq[role] < other.role_seq[role]

    return first


def blind_champions(
    rows: list[TeamGame], team: str, everyone: list[TeamGame]
) -> list[ChampionCount]:
    first = _blind_first(everyone)
    mine = [r for r in rows if r.team == team]
    counts = Counter(r.picks[role] for r in mine for role in ROLES if first(r, role))
    return [
        ChampionCount(champion=c, rate=Rate(x=x, n=len(mine), unit=Unit.games))
        for c, x in ranked(counts, OPENING)
    ]


def blind(rows: list[TeamGame], team: str, everyone: list[TeamGame]) -> list[Blind]:
    first = _blind_first(everyone)
    out = []
    for role in ROLES:
        mine = [f for f in (first(r, role) for r in rows if r.team == team) if f is not None]
        league = [f for f in (first(r, role) for r in rows if r.team != team) if f is not None]
        if mine:
            rate = Rate(x=sum(mine), n=len(mine), unit=Unit.games)
            base = Rate(x=sum(league), n=len(league), unit=Unit.games)
            out.append(
                Blind(
                    role=Role(role),
                    rate=rate,
                    league=base,
                    lift=None if one_game(rate.n) or one_game(base.n) else lift(rate, base),
                )
            )
    return out


# Rival lookups need both teams even when `rows` is a one-side cut. Each champion's counts come
# from one pass over the team's games (a champion is in a set of a game once), not one pass per
# champion.
def champions(
    rows: list[TeamGame], team: str, everyone: list[TeamGame], before: list[TeamGame] | None = None
) -> list[ChampionStat]:
    mine = [r for r in rows if r.team == team]
    then = Counter(c for r in before or [] for c in _of(r, "pick"))
    by_game = {(r.game, r.team): r for r in everyone}
    rival = {r.game: by_game.get((r.game, r.opponent)) for r in mine}
    against = {g: _of(o, "ban") if o else set() for g, o in rival.items()}
    against_pick = {g: _of(o, "pick") if o else set() for g, o in rival.items()}
    picks = {r.game: _of(r, "pick") for r in mine}
    bans = {r.game: _of(r, "ban") for r in mine}
    league = Counter(c for r in rows for c in _of(r, "pick"))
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
    games = len({r.game for r in rows})
    out = []
    for c, _ in ranked(seen):
        picked = picked_in[c]
        rate = Rate(x=len(picked), n=len(mine), unit=Unit.games)
        base = Rate(x=league[c], n=len(rows), unit=Unit.team_games).with_game_samples(games)
        prior, verdict = _prior(rate, then[c], before)
        out.append(
            ChampionStat(
                champion=c,
                picked=rate,
                previous=prior,
                held=verdict,
                league_picked=base,
                lift=lift(rate, base),
                won=Rate(x=sum(r.won for r in picked), n=len(picked), unit=Unit.games),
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
    return out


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
    picks = [c for c in stats if special(c.picked, c.league_picked, c.lift)]
    return [
        ChampionRate(
            evidence=Evidence.history,
            champion=c.champion,
            picked=c.picked,
            league_picked=c.league_picked,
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


def _nth(r: TeamGame, kind: str, i: int) -> set[str]:
    order = r.order.get(kind, [])
    if len(order) <= i:
        return set()
    champion = order[i]
    return {champion} if champion is not None else set()


def slots(mine: list[TeamGame]) -> list[Slot]:
    return [
        Slot(kind=k, number=i + 1, champions=counted(mine, lambda r, k=k, i=i: _nth(r, k, i)))
        for k in KINDS
        for i in range(5)
    ]


def phases(mine: list[TeamGame]) -> list[Slot]:
    return [
        Slot(
            kind=k,
            number=p,
            champions=counted(mine, lambda r, k=k, p=p: r.own.get((k, p), set())),
        )
        for k in KINDS
        for p in (1, 2)
    ]


def _slot(r: TeamGame, role: str) -> int | None:
    champion = r.picks.get(role)
    if champion is None:
        return None
    return r.order["pick"].index(champion) + 1


def pick_order(rows: list[TeamGame], team: str) -> list[RoleOrder]:
    out = []
    for role in ROLES:
        slotted = [(r, _slot(r, role)) for r in rows]
        mine = Counter(k for r, k in slotted if k and r.team == team)
        league = Counter(k for _, k in slotted if k)
        league_games = len({r.game for r, k in slotted if k})
        if mine:
            out.append(
                RoleOrder(
                    role=Role(role),
                    team=[Rate(x=mine[k], n=mine.total(), unit=Unit.games) for k in range(1, 6)],
                    league=[
                        Rate(x=league[k], n=league.total(), unit=Unit.team_games).with_game_samples(
                            league_games
                        )
                        for k in range(1, 6)
                    ],
                )
            )
    return out


# 20-U U1: a champion fact, not a team habit; league rate 10,181/16,952 = 60.1%.
def ban_phase1(rows: list[TeamGame]) -> list[ChampionCount]:
    total: Counter[str] = Counter()
    early: Counter[str] = Counter()
    for r in rows:
        for (kind, phase), cs in r.own.items():
            if kind == "ban":
                total.update(cs)
                if phase == 1:
                    early.update(cs)
    return [
        ChampionCount(
            champion=c,
            rate=Rate(x=early[c], n=n, unit=Unit.bans).with_game_samples(n),
        )
        for c, n in sorted(total.items())
        if n >= BAN_PHASE_MIN
    ]


# Rival lookups need the whole window even when `part` selects one side.
def build(
    conn: Connection, team: str, window: str, opponent: str | None = None, part: Part = WHOLE
) -> DraftHabitsOut:
    everyone = team_games(conn, window)
    rows = part.of(everyone)
    mine = [r for r in rows if r.team == team]
    before = part.of(previous_games(conn, team, window))
    stats = champions(rows, team, everyone, before)
    return DraftHabitsOut(
        games=len(mine),
        record=record(rows, team),
        champions=stats,
        specials=specials(stats),
        first_bans=counted(mine, lambda r: r.own.get(("ban", 1), set()), before=before),
        first_picks=counted(mine, first_pick, before=before),
        slots=slots(mine),
        phases=phases(mine),
        pick_order=pick_order(rows, team),
        blind=blind(rows, team, everyone),
        blind_champions=blind_champions(rows, team, everyone),
        starts=starts(mine, rows),
        after_loss=side_choice(rows, team, won=False),
        after_win=side_choice(rows, team, won=True),
        target_bans=target_bans(everyone, team, opponent) if opponent else [],
        ban_phase1=ban_phase1(rows),
    )
