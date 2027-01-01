from typing import TYPE_CHECKING

from lol_draft.core.draft.counters import TRAIT_EDGE, TRAIT_MIN_RANKED
from lol_draft.core.numbers.evidence import THIN, Evidence, Share
from lol_draft.core.rules import ACCURACY_OF, AFTER_LOSS_LAST, AFTER_LOSS_MIN, SERVED
from lol_draft.schemas.enums import AccuracyKind, Trend
from lol_draft.schemas.matchup.flags import Flag, FlagsOut
from lol_draft.services.game.economy import trend_of

if TYPE_CHECKING:
    from lol_draft.schemas.champions.draft_habits import HabitsOut
    from lol_draft.schemas.checks.accuracy import AccuracyRow
    from lol_draft.schemas.game.economy import EconomyOut
    from lol_draft.schemas.game.objectives import ObjectivesOut
    from lol_draft.schemas.players import PlayersOut

HELD = {ACCURACY_OF[k] for k, e in SERVED.items() if k in ACCURACY_OF and e == Evidence.repeats}


def _measure(
    kind: AccuracyKind, value: float | None, league: float | None, games: Share
) -> Flag | None:
    if value is None or games.count < THIN:
        return None
    return Flag(
        kind=kind,
        subject=None,
        side=None,
        count=games.count,
        total=games.total,
        league=None,
        value=value,
        league_value=league,
    )


def measure_lines(
    habits: HabitsOut,
    economy: EconomyOut | None,
    objectives: ObjectivesOut | None,
    players: PlayersOut,
    losses: list[bool],
) -> list[Flag]:
    out: list[Flag | None] = []
    after, last = habits.after_loss, losses[-AFTER_LOSS_LAST:]
    if after is not None and len(last) >= AFTER_LOSS_MIN:
        league = after.league_first_pick
        out.append(
            Flag(
                kind=AccuracyKind.after_loss_first_pick,
                subject=None,
                side=None,
                count=sum(last),
                total=len(last),
                league=Share(count=league.count, total=league.total),
                value=None,
                league_value=None,
            )
        )
    gd = economy.gd15 if economy else None
    if gd is not None and trend_of(gd.gold_at_15, gd.games.count) != Trend.even:
        out.append(_measure(AccuracyKind.gd15, gd.gold_at_15, 0.0, gd.games))
    if objectives is not None:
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
                side=None,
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


def build(
    habits: HabitsOut,
    economy: EconomyOut | None,
    objectives: ObjectivesOut | None,
    players: PlayersOut,
    losses: list[bool],
) -> FlagsOut:
    return FlagsOut(flags=measure_lines(habits, economy, objectives, players, losses))


def only_tested(found: FlagsOut, rows: list[AccuracyRow]) -> FlagsOut:
    held = {r.kind for r in rows if r.better} if rows else HELD
    return FlagsOut(flags=[f for f in found.flags if f.kind in held])
