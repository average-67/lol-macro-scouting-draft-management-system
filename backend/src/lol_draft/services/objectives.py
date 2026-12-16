from statistics import fmean, median
from typing import TYPE_CHECKING, Any

from lol_draft.core.evidence import Evidence, Rate, wilson
from lol_draft.core.part import WHOLE, Part
from lol_draft.core.rules import SERVED
from lol_draft.core.stats import MIN_MEAN, share_of, shrink_mean
from lol_draft.dao.build_reads import team_rows
from lol_draft.schemas.enums import CheckKey, FirstThing, Side, SideVerdict, Unit
from lol_draft.schemas.objectives import (
    BlueWins,
    ControlWards,
    FirstFact,
    FirstSide,
    FirstTake,
    LateStyle,
    MacroLine,
    ObjectivesOut,
    SidesBaseline,
    TestedLine,
    Turret,
)
from lol_draft.services import jungle
from lol_draft.services.rows import latest_home, league_rows

if TYPE_CHECKING:
    from collections.abc import Callable

    from sqlalchemy import Connection

type Row = dict[str, Any]

# 11 M2-M4, 14-wards: pseudo-games of the league x split mean
# bought: a per-minute count of the same support habit as vision, so its constant
K = {"dragon": 20, "gd15": 12, "vision": 22, "wards": 19, "plates": 20, "bought": 22}
# 2026-12-04 macro test, all 745 feeds, team x tournament cells of 10+ games
EVEN = 0.5
LANES = ("top", "mid", "bot")
TURRETS = tuple(f"{lane}{tier}" for lane in LANES for tier in (1, 2, 3))
FIRSTS = {
    FirstThing.tower: "first_tower",
    FirstThing.herald: "first_herald",
    FirstThing.dragon: "first_dragon",
    FirstThing.blood: "first_blood",
    FirstThing.grubs: "first_grubs",
}


PLATE_FALL = 840  # plates fall at 14:00
OUTER = {
    "top",
    "mid",
    "bot",
    "top1",
    "mid1",
    "bot1",
}  # 2025 feeds name the outer turret's plates by lane alone, 2026 feeds by lane and tier


# entries "lane:clock"; inner-turret plates (tiers 2 and 3, 2026 feeds only) are another scale
def outer_plates(plates: list[str] | None) -> int:
    return sum(e.split(":")[0] in OUTER and int(e.split(":")[1]) < PLATE_FALL for e in plates or [])


def _ratio(top: float | None, bottom: float | None) -> float | None:
    return None if top is None or not bottom else top / bottom


def measured(rows: list[Row]) -> list[Row]:
    gold: dict[str, list[float | None]] = {}
    for r in rows:
        gold.setdefault(r["game"], []).append(r["gold_15"])
    out = []
    for r in rows:
        both = [g for g in gold[r["game"]] if g is not None]
        known = r["gold_15"] is not None and len(both) == len(gold[r["game"]])
        out.append(
            r
            | {
                "gd15": 2 * r["gold_15"] - sum(both) if known else None,
                "dragon_share": _ratio(r["dragons"], r["dragons_total"]),
                "vision_pm": _ratio(r["vision_score"], r["minutes"]),
                "wards_pm": _ratio(r["wards_cleared"], r["minutes"]),
                "bought_pm": _ratio(r["wards_bought"], r["minutes"]),
                "outer_plates": outer_plates(r["plates"]),
            }
        )
    return out


class Scope:
    def __init__(self, conn: Connection, team: str, window: str, part: Part = WHOLE) -> None:
        self.rows = measured(team_rows(conn, window))
        everything = [r for r in self.rows if r["team"] == team]
        leagues = {r["league"] for r in everything}
        self.league = league_rows([r for r in self.rows if r["league"] in leagues], team)
        # the league and the latest event stay the window's: a side slice is read against them
        self.last = latest_home(everything) if everything else None
        self.mine = [r for r in everything if part.side is None or r["side"] == part.side]
        self.team = team


def line(mine: list[Row], league: list[Row], column: str, k: float, *, total: int) -> MacroLine:
    values = [r[column] for r in mine if r[column] is not None]
    base = [r[column] for r in league if r[column] is not None]
    prior = fmean(base) if base else 0.0
    mean = fmean(values) if len(values) >= MIN_MEAN else prior
    return MacroLine(
        team=round(mean, 4),
        league=round(prior, 4),
        league_games=len(base),
        shrunk=round(shrink_mean(mean, len(values), prior, k), 4),
        games=Rate(x=len(values), n=total, unit=Unit.games),
    )


def with_opponent(rows: list[Row], everyone: list[Row]) -> list[Row]:
    by_game: dict[str, list[Row]] = {}
    for r in everyone:
        by_game.setdefault(r["game"], []).append(r)
    return [
        r
        | {
            "their_objectives": o["objectives"],
            "their_towers": o["towers"],
        }
        for r in rows
        for o in by_game[r["game"]]
        if o["team"] != r["team"]
    ]


# entries "name:clock"
def _first(entries: list[str] | None) -> int | None:
    for e in entries or []:
        return int(e.split(":")[1])
    return None


def took_first(games: list[Row]) -> list[tuple[bool, int]]:
    out = []
    for g in games:
        own, theirs = _first(g["towers"]), _first(g["their_towers"])
        if own is None and theirs is None:
            continue
        if theirs is None or (own is not None and own < theirs):
            out.append((True, own or 0))
        else:
            out.append((False, theirs))
    return out


def _median(values: list[int]) -> float | None:
    return median(values) if len(values) >= MIN_MEAN else None


def _clocks(games: list[Row], column: str, name: str) -> list[int]:
    return [int(c) for g in games for e in g[column] or [] for n, c in [e.split(":")] if n == name]


def turrets(mine: list[Row], league: list[Row]) -> list[Turret]:
    out = []
    for name in TURRETS:
        took, lost = _clocks(mine, "towers", name), _clocks(mine, "their_towers", name)
        everyone = _clocks(league, "towers", name)
        out.append(
            Turret(
                evidence=Evidence.history,
                turret=name,
                took=Rate(x=len(took), n=len(mine), unit=Unit.games),
                clock=_median(took),
                league=Rate(x=len(everyone), n=len(league), unit=Unit.teamgames),
                league_clock=_median(everyone),
                lost=Rate(x=len(lost), n=len(mine), unit=Unit.games),
                lost_clock=_median(lost),
            )
        )
    return out


def for_sides(
    mine: list[Row], league: list[Row], outcomes: Callable[[list[Row]], list[tuple[bool, int]]]
) -> SidesBaseline | None:
    rates, theirs = {}, {}
    for side in Side:
        theirs[side] = len(outcomes([r for r in mine if r["side"] == side]))
        found = outcomes([r for r in league if r["side"] == side])
        rates[side] = Rate(x=sum(1 for r in found if r[0]), n=len(found), unit=Unit.teamgames)
    counted = sum(theirs[s] for s in Side if rates[s].n)
    if not counted:
        return None
    share = sum(theirs[s] * rates[s].x / rates[s].n for s in Side if rates[s].n) / counted
    return SidesBaseline(
        share=round(share, 4),
        blue=rates[Side.blue],
        red=rates[Side.red],
        their_blue=theirs[Side.blue],
        their_red=theirs[Side.red],
    )


# 21-audit D4: only the first turret keeps a clock; epic first-take clocks do not repeat
# (decisions section 5, 11 M5), and the lane shares of the first turret cut with D5
def first_turret(mine: list[Row], league: list[Row]) -> FirstTake:
    took = took_first(mine)
    own = [clock for won, clock in took if won]
    return FirstTake(
        evidence=Evidence.history,
        took=Rate(x=len(own), n=len(took), unit=Unit.games),
        clock=_median(own),
        league_clock=_median([clock for won, clock in took_first(league) if won]),
        league=for_sides(mine, league, took_first),
    )


# 17-D3 S1: blue takes the first herald and grubs, red the first dragon: read against the league's
# rate for the team's own side mix
def first_takes(mine: list[Row], league: list[Row]) -> list[FirstSide]:
    out = []
    for first in (FirstThing.herald, FirstThing.dragon, FirstThing.grubs):
        column = FIRSTS[first]

        def outcomes(rows: list[Row], field: str = column) -> list[tuple[bool, int]]:
            return [(bool(r[field]), 0) for r in rows]

        out.append(
            FirstSide(
                evidence=Evidence.history,
                first=first,
                took=Rate(
                    x=len(outcomes([r for r in mine if r[column]])), n=len(mine), unit=Unit.games
                ),
                league=for_sides(mine, league, outcomes),
            )
        )
    return out


def firsts(cell: list[Row]) -> list[FirstFact]:
    out = []
    for first, column in FIRSTS.items():
        had = [r for r in cell if r[column]]
        rate = Rate(x=sum(bool(r["win"]) for r in had), n=len(had), unit=Unit.games)
        out.append(FirstFact(evidence=Evidence.history, first=first, rate=rate))
    return out


# judged on series count: games in a series are not independent (11 M6); one pooled fact, never a
# per-split edge
def blue_wins(rows: list[Row], cell: list[Row]) -> BlueWins:
    blue = [r for r in cell if r["side"] == Side.blue]
    rate = Rate(x=sum(bool(r["win"]) for r in blue), n=len(blue), unit=Unit.games)
    series = len({r["series"] for r in blue})
    share = share_of(rate) or 0
    low, high = wilson(round(share * series), series)
    within = low is None or high is None or low <= EVEN <= high
    leader = SideVerdict.blue if share >= EVEN else SideVerdict.red
    everyone = [r for r in rows if r["side"] == Side.blue]
    return BlueWins(
        rate=rate,
        series_count=series,
        verdict=SideVerdict.within_chance if within else leader,
        pooled=Rate(x=sum(bool(r["win"]) for r in everyone), n=len(everyone), unit=Unit.games),
    )


def tested(base: MacroLine, key: CheckKey) -> TestedLine:
    return TestedLine(**dict(base), evidence=SERVED[key], test=key)


def control_wards(mine: list[Row], league: list[Row], total: int) -> ControlWards:
    base = line(mine, league, "bought_pm", K["bought"], total=total)
    return ControlWards(
        **dict(base),
        evidence=SERVED[CheckKey.macro_control_wards],
        test=CheckKey.macro_control_wards,
        placed=Rate(
            x=sum(r["control_wards_enemy"] for r in mine),
            n=sum(r["control_wards"] for r in mine),
            unit=Unit.wards,
        ),
    )


def late_game(mine: list[Row], league: list[Row]) -> LateStyle | None:
    snapshots = sum(r["late_snapshots"] or 0 for r in mine)
    if not snapshots:
        return None
    return LateStyle(
        evidence=Evidence.history,
        grouped=Rate(x=sum(r["late_grouped"] or 0 for r in mine), n=snapshots, unit=Unit.snapshots),
        league=Rate(
            x=sum(r["late_grouped"] or 0 for r in league),
            n=sum(r["late_snapshots"] or 0 for r in league),
            unit=Unit.snapshots,
        ),
        games=sum(bool(r["late_snapshots"]) for r in mine),
    )


def build(conn: Connection, team: str, window: str, part: Part = WHOLE) -> ObjectivesOut | None:
    s = Scope(conn, team, window, part)
    if s.last is None or not s.mine:
        return None
    total = len(s.mine)
    event = [r for r in s.rows if r["event"] == s.last["event"]]
    cell = [
        r for r in s.rows if r["league"] == s.last["league"] and r["season"] == s.last["season"]
    ]
    mine, league = with_opponent(s.mine, s.rows), with_opponent(s.league, s.rows)
    return ObjectivesOut(
        turrets=turrets(mine, league),
        first_turret=first_turret(mine, league),
        first_takes=first_takes(mine, league),
        dragon_share=tested(
            line(s.mine, s.league, "dragon_share", K["dragon"], total=total),
            CheckKey.macro_dragon_share,
        ),
        control_wards=control_wards(s.mine, s.league, total),
        vision=tested(
            line(s.mine, s.league, "vision_pm", K["vision"], total=total), CheckKey.macro_vision
        ),
        wards_cleared=tested(
            line(s.mine, event, "wards_pm", K["wards"], total=total), CheckKey.macro_wards_cleared
        ),
        late_game=late_game(s.mine, s.league),
        competition=s.last["league"],
        season=s.last["season"],
        firsts=firsts(cell),
        blue_wins=blue_wins(s.rows, cell),
        jungle=jungle.build(conn, team, window) if part == WHOLE else None,
    )
