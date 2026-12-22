from dataclasses import dataclass
from statistics import fmean, median
from typing import TYPE_CHECKING, Any

from lol_draft.core.evidence import Share
from lol_draft.core.maps import (
    VISION_KINDS,
    VISION_SECONDS,
    blue_view,
    in_ward_gap,
    in_zone,
)
from lol_draft.core.part import WHOLE, Part
from lol_draft.core.stats import MIN_MEAN, shrink_mean
from lol_draft.dao.build_reads.objectives import (
    first_take_clocks,
    jungle_first_clears,
    vision_events,
)
from lol_draft.dao.build_reads.units import detail_team_rows
from lol_draft.schemas.enums import FirstThing, Side
from lol_draft.schemas.objectives import (
    DragonShare,
    EpicByNine,
    FirstClear,
    FirstSide,
    FirstTake,
    ObjectivesOut,
    SidesBaseline,
    Turret,
    Vision,
    VisionBefore,
    WardsCleared,
)
from lol_draft.services import jungle
from lol_draft.services.inhibitors import first_inhibitor
from lol_draft.services.rows import latest_home, league_rows

if TYPE_CHECKING:
    from collections.abc import Callable

    from sqlalchemy import Connection

type Row = dict[str, Any]

# pseudo-games of the league x split mean
# bought: a per-minute count of the same support habit as vision, so its constant
K = {"dragon": 20, "gd15": 12, "vision": 22, "wards": 19, "plates": 20, "bought": 22}
LANES = ("top", "mid", "bot")
TURRETS = tuple(f"{lane}{tier}" for lane in LANES for tier in (1, 2, 3))
FIRSTS = {
    FirstThing.tower: "first_tower",
    FirstThing.herald: "first_herald",
    FirstThing.dragon: "first_dragon",
    FirstThing.blood: "first_blood",
    FirstThing.grubs: "first_grubs",
}


# the first-take kinds served with a clock: the column that says the team took it first, and the
# kind in `objective_takes`
CLOCKED = {
    FirstThing.herald: "herald",
    FirstThing.dragon: "dragon",
    FirstThing.grubs: "grubs",
}

EPIC_BY = 540  # 9:00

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
                "outer_plates": None if r["plates"] is None else outer_plates(r["plates"]),
            }
        )
    return out


# the clock of a team's own first herald, dragon or grubs, kept only where it took it first
def with_clocks(rows: list[Row], clocks: dict[tuple[str, str, str], int]) -> list[Row]:
    return [
        r
        | {
            f"clock_{kind}": clocks.get((r["game"], r["team"], kind)) if r[FIRSTS[first]] else None
            for first, kind in CLOCKED.items()
        }
        for r in rows
    ]


class Scope:
    def __init__(self, conn: Connection, team: str, window: str, part: Part = WHOLE) -> None:
        self.clocks = first_take_clocks(conn, window)
        self.rows = with_clocks(measured(detail_team_rows(conn, window)), self.clocks)
        everything = [r for r in self.rows if r["team"] == team]
        leagues = {r["league"] for r in everything}
        self.league = league_rows([r for r in self.rows if r["league"] in leagues], team)
        # the league and the latest event stay the window's: a side slice is read against them
        self.last = latest_home(everything) if everything else None
        self.mine = [r for r in everything if part.side is None or r["side"] == part.side]
        self.team = team


@dataclass(frozen=True)
class Mean:
    """One team average beside the league's, pulled toward the league by its sample size.

    The answers carry `team` and `league` (null under MIN_MEAN values) and `games`; `gap`, the
    pulled average minus the league's, is for the evaluation only.
    """

    team: float | None
    league: float | None
    league_games: int
    gap: float
    games: Share


def _mean(values: list[float]) -> float | None:
    return fmean(values) if len(values) >= MIN_MEAN else None


def line(mine: list[Row], league: list[Row], column: str, k: float, *, total: int) -> Mean:
    values = [r[column] for r in mine if r[column] is not None]
    base = [r[column] for r in league if r[column] is not None]
    own, theirs = _mean(values), _mean(base)
    prior = fmean(base) if base else 0.0
    shrunk = shrink_mean(prior if own is None else own, len(values), prior, k)
    return Mean(
        team=None if own is None else round(own, 4),
        league=None if theirs is None else round(theirs, 4),
        league_games=len(base),
        gap=round(shrunk, 4) - round(prior, 4),
        games=Share(count=len(values), total=total),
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
                turret=name,
                took=Share(count=len(took), total=len(mine)),
                clock=_median(took),
                league=Share(count=len(everyone), total=len(league)),
                league_clock=_median(everyone),
                lost=Share(count=len(lost), total=len(mine)),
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
        rates[side] = Share(count=sum(1 for r in found if r[0]), total=len(found))
    counted = sum(theirs[s] for s in Side if rates[s].total)
    if not counted:
        return None
    share = (
        sum(theirs[s] * rates[s].count / rates[s].total for s in Side if rates[s].total) / counted
    )
    return SidesBaseline(
        share=round(share, 4),
        blue=rates[Side.blue],
        red=rates[Side.red],
        their_blue=theirs[Side.blue],
        their_red=theirs[Side.red],
    )


# only the first turret keeps a clock: the clocks of first epic takes do not repeat
def first_turret(mine: list[Row], league: list[Row]) -> FirstTake:
    took = took_first(mine)
    own = [clock for won, clock in took if won]
    return FirstTake(
        took=Share(count=len(own), total=len(took)),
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

        clock = f"clock_{CLOCKED[first]}"
        out.append(
            FirstSide(
                first=first,
                took=Share(count=len(outcomes([r for r in mine if r[column]])), total=len(mine)),
                clock=_median([r[clock] for r in mine if r[clock] is not None]),
                league_clock=_median([r[clock] for r in league if r[clock] is not None]),
                league=for_sides(mine, league, outcomes),
            )
        )
    return out


def dragon_share(mine: list[Row], league: list[Row]) -> DragonShare:
    def dragons(rows: list[Row]) -> Share:
        return Share(
            count=sum(r["dragons"] or 0 for r in rows),
            total=sum(r["dragons_total"] or 0 for r in rows),
        )

    return DragonShare(dragons=dragons(mine), league=dragons(league))


# GRID games only: a game without objective times is not counted
def first_epic_by_9(
    mine: list[Row], league: list[Row], clocks: dict[tuple[str, str, str], int]
) -> EpicByNine:
    seen = {game for game, _, _ in clocks}
    early = {(game, team) for (game, team, _), t in clocks.items() if t <= EPIC_BY}

    def share(rows: list[Row]) -> Share:
        known = [r for r in rows if r["game"] in seen]
        return Share(count=sum((r["game"], r["team"]) in early for r in known), total=len(known))

    return EpicByNine(took=share(mine), league=share(league))


def first_clears(
    mine: list[Row], clears: dict[tuple[str, str], tuple[str, int]]
) -> list[FirstClear]:
    by_champion: dict[str, list[int]] = {}
    for r in mine:
        if found := clears.get((r["game"], r["team"])):
            by_champion.setdefault(found[0], []).append(found[1])
    return [
        FirstClear(champion=c, games=len(ts), median_s=_median(ts))
        for c, ts in sorted(by_champion.items(), key=lambda kv: (-len(kv[1]), kv[0]))
    ]


def vision(mine: list[Row], league: list[Row], total: int) -> Vision:
    base = line(mine, league, "vision_pm", K["vision"], total=total)
    return Vision(vision_per_min=base.team, league_vision_per_min=base.league, games=base.games)


def wards_cleared(mine: list[Row], event: list[Row], total: int) -> WardsCleared:
    base = line(mine, event, "wards_pm", K["wards"], total=total)
    return WardsCleared(
        wards_cleared_per_min=base.team,
        league_wards_cleared_per_min=base.league,
        games=base.games,
    )


# a take counts when the team placed a Control Ward in the zone in the 90 s before it; games of the
# months GRID undercounts placements are left out and counted
def vision_before(conn: Connection, window: str, mine: list[Row]) -> list[VisionBefore]:
    takes, wards = vision_events(conn, window)
    kept = [r for r in mine if not in_ward_gap(r["started_at"])]
    found: dict[str, list[bool]] = {kind: [] for kind in VISION_KINDS}
    for r in kept:
        key, red = (r["game"], r["team"]), r["side"] == Side.red
        spots = [(t, *blue_view(x, y, red=red)) for t, x, y in wards.get(key, [])]
        for kind, at in takes.get(key, []):
            found[kind].append(
                any(at - VISION_SECONDS <= t <= at and in_zone(kind, (x, y)) for t, x, y in spots)
            )
    if not kept:
        return []
    return [
        VisionBefore(
            objective=kind,
            with_ward=Share(count=sum(hits), total=len(hits)),
            games_with_data=len(kept),
            no_data_games=len(mine) - len(kept),
        )
        for kind, hits in found.items()
    ]


def build(conn: Connection, team: str, window: str, part: Part = WHOLE) -> ObjectivesOut | None:
    s = Scope(conn, team, window, part)
    if s.last is None or not s.mine:
        return None
    total = len(s.mine)
    event = league_rows([r for r in s.rows if r["event"] == s.last["event"]], team)
    mine, league = with_opponent(s.mine, s.rows), with_opponent(s.league, s.rows)
    return ObjectivesOut(
        turrets=turrets(mine, league),
        first_turret=first_turret(mine, league),
        first_takes=first_takes(mine, league),
        first_inhibitor=first_inhibitor(conn, window, s.mine, s.league),
        first_epic_by_9=first_epic_by_9(s.mine, s.league, s.clocks),
        first_clears=first_clears(s.mine, jungle_first_clears(conn, window)),
        dragon_share=dragon_share(s.mine, s.league),
        vision=vision(s.mine, s.league, total),
        wards_cleared=wards_cleared(s.mine, event, total),
        vision_before=vision_before(conn, window, s.mine),
        jungle=jungle.build(conn, team, window) if part == WHOLE else None,
    )
