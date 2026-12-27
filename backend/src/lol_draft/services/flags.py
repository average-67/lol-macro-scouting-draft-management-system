from typing import TYPE_CHECKING

from lol_draft.core.counters import TRAIT_EDGE, TRAIT_MIN_RANKED
from lol_draft.core.evidence import THIN, Evidence, Share
from lol_draft.core.rules import ACCURACY_OF, SERVED
from lol_draft.schemas.draft_habits import HabitsOut
from lol_draft.schemas.economy import EconomyOut
from lol_draft.schemas.enums import AccuracyKind, Feature, Side, Trend
from lol_draft.schemas.flags import Flag, FlagsOut
from lol_draft.schemas.objectives import ObjectivesOut
from lol_draft.schemas.players import PlayersOut
from lol_draft.services.economy import trend_of

if TYPE_CHECKING:
    from collections.abc import Callable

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


# the team's tested measures, from the answers already built for the window; result-only games have
# no economy and no objectives
def measure_lines(
    habits: HabitsOut,
    economy: EconomyOut | None,
    objectives: ObjectivesOut | None,
    players: PlayersOut,
) -> list[Flag]:
    out: list[Flag | None] = []
    after = habits.after_win
    if after is not None and after.red.total >= THIN:
        out.append(
            Flag(
                kind=AccuracyKind.after_win_red,
                subject=None,
                side=Side.red,
                count=after.red.count,
                total=after.red.total,
                league=Share(count=after.league_red.count, total=after.league_red.total),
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


# only calls whose test held up are flags; `measures` are the team's, from `measure_lines`
def gather(measures: list[Flag]) -> FlagsOut:
    return FlagsOut(flags=[f for f in measures if f.kind in HELD])


READS = (Feature.habits, Feature.economy, Feature.objectives, Feature.players)


# Composed at request time from the stored whole-window answers: nothing is counted anew. None when
# the team has no games in the window.
def from_answers(read: Callable[[Feature], object]) -> FlagsOut | None:
    habits, economy, objectives, players = (read(f) for f in READS)
    if habits is None or players is None:
        return None
    return gather(
        measure_lines(
            HabitsOut.model_validate(habits),
            None if economy is None else EconomyOut.model_validate(economy),
            None if objectives is None else ObjectivesOut.model_validate(objectives),
            PlayersOut.model_validate(players),
        )
    )
