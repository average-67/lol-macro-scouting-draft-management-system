from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.counters import (
    FLAG_MIN_GAMES,
    FLAG_SHARE,
    PROTECT_MIN_PICKS,
    PROTECT_RECENT,
    PROTECT_TOP,
    TRAIT_EDGE,
    TRAIT_MIN_RANKED,
)
from lol_draft.core.evidence import THIN, Evidence, Share
from lol_draft.core.order import ranked
from lol_draft.core.rules import ACCURACY_OF, SERVED
from lol_draft.schemas.enums import AccuracyKind, Trend
from lol_draft.schemas.flags import Flag, FlagsOut
from lol_draft.services.economy import trend_of
from lol_draft.services.rows import TeamGame, league_rows

if TYPE_CHECKING:
    from lol_draft.schemas.draft_habits import HabitsOut
    from lol_draft.schemas.economy import EconomyOut
    from lol_draft.schemas.objectives import ObjectivesOut
    from lol_draft.schemas.players import PlayersOut

HELD = {ACCURACY_OF[k] for k, e in SERVED.items() if k in ACCURACY_OF and e == Evidence.repeats}


# champions the team bans in FLAG_SHARE of its games or more, over FLAG_MIN_GAMES games at least
def ban_lines(rows: list[TeamGame], team: str) -> list[Flag]:
    mine = [r for r in rows if r.team == team]
    if len(mine) < FLAG_MIN_GAMES:
        return []
    others = league_rows(rows, team)
    taken: dict[str, int] = defaultdict(int)
    for r in mine:
        for c in r.named("ban"):
            taken[c] += 1
    league = Counter(c for r in others for c in r.named("ban"))
    found = [
        Flag(
            kind=AccuracyKind.ban_line,
            subject=c,
            count=n,
            total=len(mine),
            league=Share(count=league[c], total=len(others)),
            value=None,
            league_value=None,
        )
        for c, n in taken.items()
        if n / len(mine) >= FLAG_SHARE
    ]
    return sorted(found, key=lambda f: (-f.count, f.subject or ""))


# the team's most played picks of its latest games, with how often opponents ban them
def protect_lines(rows: list[TeamGame], team: str) -> list[Flag]:
    mine = [r for r in rows if r.team == team]
    if len(mine) < THIN:
        return []
    by_game = {(r.game, r.team): r for r in rows}
    against = {r.game: by_game.get((r.game, r.opponent)) for r in mine}
    apart = [r for r in rows if team not in (r.team, r.opponent)]
    counts = Counter(c for r in mine[-PROTECT_RECENT:] for c in r.picks.values())
    top = [c for c, k in ranked(counts)[:PROTECT_TOP] if k >= PROTECT_MIN_PICKS]
    return [
        Flag(
            kind=AccuracyKind.protect,
            subject=c,
            count=sum((o := against[r.game]) is not None and c in o.named("ban") for r in mine),
            total=len(mine),
            league=Share(count=sum(c in r.named("ban") for r in apart), total=len(apart)),
            value=None,
            league_value=None,
        )
        for c in top
    ]


def _measure(kind: AccuracyKind, value: float, league: float, games: Share) -> Flag | None:
    if games.count < THIN:
        return None
    return Flag(
        kind=kind,
        subject=None,
        count=games.count,
        total=games.total,
        league=None,
        value=value,
        league_value=league,
    )


# the team's tested measures, from the answers already built for the window
def measure_lines(
    habits: HabitsOut, economy: EconomyOut, objectives: ObjectivesOut, players: PlayersOut
) -> list[Flag]:
    out: list[Flag | None] = []
    after = habits.after_win
    if after is not None and after.red.total >= THIN:
        out.append(
            Flag(
                kind=AccuracyKind.after_win_red,
                subject=None,
                count=after.red.count,
                total=after.red.total,
                league=Share(count=after.league_red.count, total=after.league_red.total),
                value=None,
                league_value=None,
            )
        )
    gd = economy.gd15
    if gd is not None and trend_of(gd.gold_at_15, gd.games.count) != Trend.even:
        out.append(_measure(AccuracyKind.gd15, gd.gold_at_15, 0.0, gd.games))
    v, w = objectives.vision, objectives.wards_cleared
    out += [
        _measure(AccuracyKind.vision, v.vision_per_min, v.league_vision_per_min, v.games),
        _measure(
            AccuracyKind.wards_cleared,
            w.wards_cleared_per_min,
            w.league_wards_cleared_per_min,
            w.games,
        ),
    ]
    for p in players.players:
        out += [
            Flag(
                kind=AccuracyKind(f"trait_{t.trait}"),
                subject=p.name,
                count=t.played.count,
                total=t.played.total,
                league=None,
                value=t.value,
                league_value=t.league,
            )
            for t in p.traits
            if t.played.count >= THIN
            and t.ranked >= TRAIT_MIN_RANKED
            and (t.rank <= TRAIT_EDGE or t.rank > t.ranked - TRAIT_EDGE)
        ]
    return [f for f in out if f is not None]


# only calls whose test held up are flags; `measures` are the team's, from `measure_lines`
def gather(rows: list[TeamGame], team: str, measures: list[Flag]) -> FlagsOut:
    found = [*ban_lines(rows, team), *protect_lines(rows, team), *measures]
    return FlagsOut(flags=[f for f in found if f.kind in HELD])
