from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence, Share
from lol_draft.core.order import ranked
from lol_draft.core.part import GAME_NUMBERS, WHOLE, Part
from lol_draft.core.rules import REPEATS_MIN_COUNT, REPEATS_MIN_GAMES, SERVED
from lol_draft.schemas.draft_habits import (
    BanImpact,
    ChampionCount,
    ChampionStat,
    Combo,
    GameNumberRow,
    HabitsOut,
    Record,
    Repeat,
    SideChoice,
)
from lol_draft.schemas.enums import BanImpactCode, CheckKey, RepeatKind, Side
from lol_draft.services import fearless
from lol_draft.services.counters import ban_rate, pick_rate
from lol_draft.services.pools import BANNED, OPEN, ban_states
from lol_draft.services.rows import TeamGame, league_rows, team_games

if TYPE_CHECKING:
    from collections.abc import Callable

    from sqlalchemy import Connection


TARGET_BANS = 5
OPENING = 6  # champions listed for first bans and first picks


def _games(xs: list[TeamGame], test: Callable[[TeamGame], bool]) -> Share:
    return Share(count=sum(test(r) for r in xs), total=len(xs))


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
    def combo(xs: list[TeamGame], *, red: bool, first: bool) -> Share:
        return _games(xs, lambda r: r.red == red and r.first_pick == first)

    def won(xs: list[TeamGame], *, red: bool, first: bool) -> Share:
        return _games([r for r in xs if r.red == red and r.first_pick == first], lambda r: r.won)

    return [
        Combo(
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
        banned=_games(arms[BANNED], lambda g: g.won),
        open=_games(arms[OPEN], lambda g: g.won),
        code=BanImpactCode.small_drop
        if SERVED[CheckKey.ban_impact] == Evidence.repeats
        else BanImpactCode.no_clear_drop,
    )


def champions(
    rows: list[TeamGame],
    team: str,
    everyone: list[TeamGame],
    states: dict[tuple[str, str], dict[str, str]] | None = None,
) -> list[ChampionStat]:
    mine = [r for r in rows if r.team == team]
    by_game = {(r.game, r.team): r for r in everyone}
    rival = {r.game: by_game.get((r.game, r.opponent)) for r in mine}
    against = {g: _of(o, "ban") if o else set() for g, o in rival.items()}
    picks = {r.game: _of(r, "pick") for r in mine}
    bans = {r.game: _of(r, "ban") for r in mine}
    others = league_rows(rows, team)
    league = Counter(c for r in others for c in _of(r, "pick"))
    seen = Counter(c for r in mine for c in picks[r.game] | bans[r.game] | against[r.game])
    picked_in: dict[str, list[TeamGame]] = defaultdict(list)
    banned: dict[str, list[TeamGame]] = defaultdict(list)
    banned_against: dict[str, list[TeamGame]] = defaultdict(list)
    for r in mine:
        for c in picks[r.game]:
            picked_in[c].append(r)
        for c in bans[r.game]:
            banned[c].append(r)
        for c in against[r.game]:
            banned_against[c].append(r)
    out = []
    for c, _ in ranked(seen):
        picked = picked_in[c]
        rate = Share(count=len(picked), total=len(mine))
        base = Share(count=league[c], total=len(others))
        out.append(
            ChampionStat(
                champion=c,
                picked=rate,
                league=base,
                won=Share(count=sum(r.won for r in picked), total=len(picked)),
                ban_impact=_impact(mine, states or {}, c),
                banned=ban_rate(banned[c], len(mine)),
                banned_against=ban_rate(banned_against[c], len(mine)),
            )
        )
    return out


def counted(
    mine: list[TeamGame],
    choose: Callable[[TeamGame], set[str]],
    k: int = OPENING,
    *,
    bans: bool = False,
) -> list[ChampionCount]:
    taken: dict[str, list[TeamGame]] = defaultdict(list)
    for r in mine:
        for c in choose(r):
            taken[c].append(r)
    out = []
    for c, _ in ranked(Counter({c: len(g) for c, g in taken.items()}), k):
        rate = (ban_rate if bans else pick_rate)(taken[c], len(mine))
        out.append(ChampionCount(champion=c, rate=rate))
    return out


def first_pick(r: TeamGame) -> set[str]:
    order = r.order.get("pick", [])
    return {order[0]} if order and order[0] is not None else set()


def repeats(mine: list[TeamGame], others: list[TeamGame]) -> list[Repeat]:
    if len(mine) < REPEATS_MIN_GAMES:
        return []
    choose = {
        RepeatKind.pick: lambda r: r.named("pick"),
        RepeatKind.ban: lambda r: r.named("ban"),
        RepeatKind.first_pick: first_pick,
    }
    out = []
    for kind, pick in choose.items():
        ours = Counter(c for r in mine for c in pick(r))
        theirs = Counter(c for r in others for c in pick(r))
        out += [
            Repeat(
                kind=kind,
                champion=c,
                rate=Share(count=n, total=len(mine)),
                league=Share(count=theirs[c], total=len(others)),
            )
            for c, n in ours.items()
            if n >= REPEATS_MIN_COUNT
        ]
    kinds = list(RepeatKind)
    return sorted(out, key=lambda x: (-x.rate.count, kinds.index(x.kind), x.champion))


# Whether a pick is new follows `StageSummary.new`: no player of the game's lineup had played it
# earlier in the window (rows are in game order).
def by_game_number(mine: list[TeamGame]) -> list[GameNumberRow]:
    played: dict[str, set[str]] = defaultdict(set)
    fresh: Counter[int] = Counter()
    picks: Counter[int] = Counter()
    for r in mine:
        lineup = set(r.player_of.values())
        new = [c for c in r.named("pick") if not any(c in played[p] for p in lineup)]
        fresh[r.number] += len(new)
        picks[r.number] += len(r.named("pick"))
        for c, player in r.player_of.items():
            played[player].add(c)
    out = []
    for n in GAME_NUMBERS:
        xs = [r for r in mine if r.number == n]
        out.append(
            GameNumberRow(
                game_number=n,
                games=len(xs),
                top_picks=counted(xs, lambda r: r.named("pick")),
                top_bans=counted(xs, lambda r: r.named("ban"), bans=True),
                new_picks=Share(count=fresh[n], total=picks[n]),
            )
        )
    return out


# Rival lookups need the whole window even when `part` selects one side.
def build(conn: Connection, team: str, window: str, part: Part = WHOLE) -> HabitsOut:
    everyone = team_games(conn, window)
    rows = part.of(everyone)
    mine = [r for r in rows if r.team == team]
    stats = champions(rows, team, everyone, ban_states(conn))
    return HabitsOut(
        record=record(rows, team),
        champions=stats,
        first_bans=counted(mine, lambda r: r.own.get(("ban", 1), set()), bans=True),
        first_picks=counted(mine, first_pick),
        starts=starts(mine, league_rows(rows, team)),
        after_loss=side_choice(rows, team, won=False),
        after_win=side_choice(rows, team, won=True),
        fearless=fearless.build(conn, team, window) if part == WHOLE else None,
        repeats=repeats(mine, league_rows(rows, team)),
        by_game_number=by_game_number(mine) if part == WHOLE else None,
    )
