from collections import Counter
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft.pools import ROLES
from lol_draft.core.numbers.evidence import Share
from lol_draft.core.numbers.part import WHOLE, Part
from lol_draft.core.numbers.samples import mean_of
from lol_draft.core.numbers.stats import shrink_mean
from lol_draft.dao.reads.objectives import gold_leads
from lol_draft.dao.reads.seats import detail_player_rows
from lol_draft.schemas.enums import Role, Trend, WonWhen
from lol_draft.schemas.game.economy import (
    ControlWards,
    EconomyOut,
    Gd15,
    LadderStep,
    OuterPlates,
    PlayerLine,
    RoleLane,
    WonShare,
)
from lol_draft.services.game.objectives import K, Mean, Scope, line
from lol_draft.services.players.levels import Levels
from lol_draft.services.players.players import current

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

type Row = dict[str, Any]

GD15_WORD_GOLD = 500
GD15_WORD_GAMES = 10
K_CS = 17
CS_OFF = 0.5
SHORT, LONG = 25, 35


def gd15_mean(mine: list[Row]) -> Mean:
    return line(mine, [], "gd15", K["gd15"], total=len(mine))


def trend_of(gold_at_15: float | None, games: int) -> Trend:
    if gold_at_15 is None:
        return Trend.even
    shrunk = shrink_mean(gold_at_15, games, 0.0, K["gd15"])
    if games >= GD15_WORD_GAMES and abs(round(shrunk, 4)) > GD15_WORD_GOLD:
        return Trend.ahead if shrunk > 0 else Trend.behind
    return Trend.even


def gd15_trend(mine: list[Row]) -> Trend:
    base = gd15_mean(mine)
    return trend_of(base.team, base.games.count)


def gd15(mine: list[Row]) -> Gd15:
    base = gd15_mean(mine)
    known = [r["gd15"] for r in mine if r["gd15"] is not None]
    return Gd15(
        gold_at_15=base.team,
        ahead_in=Share(count=sum(v > 0 for v in known), total=len(known)),
        games=base.games,
    )


def _in(seats: list[Row], rows: list[Row]) -> list[Row]:
    keys = {(r["game"], r["team"]) for r in rows}
    return [p for p in seats if p["role"] and (p["game"], p["team"]) in keys]


def lanes(seats: list[Row], mine: list[Row], team: str, five: dict[str, str]) -> list[RoleLane]:
    counts = Counter((p["game"], p["team"], p["role"]) for p in seats)
    lane: dict[tuple[int, str], list[Row]] = {}
    for p in seats:
        if counts[p["game"], p["team"], p["role"]] == 1:
            lane.setdefault((p["game"], p["role"]), []).append(p)
    games = {r["game"] for r in mine}
    out = []
    for role in ROLES:
        diffs = [
            p["gold_15"] - o["gold_15"]
            for (game, r), seated in lane.items()
            if r == role and game in games
            for p in seated
            for o in seated
            if p["team"] == team != o["team"]
            and p["player"] == five.get(role)
            and p["gold_15"] is not None
            and o["gold_15"] is not None
        ]
        gd = mean_of(diffs, 1)
        out.append(RoleLane(role=Role(role), gold_diff_15=gd, games=len(diffs)))
    return out


def _cs(rows: list[Row]) -> float | None:
    values = [r["cs_15"] for r in rows if r["cs_15"] is not None and r["cs_15"] == r["cs_15"]]
    return mean_of(values, 2)


def players(
    mine: list[Row], league: list[Row], five: dict[str, str], levels: Levels
) -> list[PlayerLine]:
    out = []
    for role in ROLES:
        own = [p for p in mine if p["role"] == role and p["player"] == five.get(role)]
        if not own:
            continue
        base = [p for p in league if p["role"] == role]
        out.append(
            PlayerLine(
                role=Role(role),
                name=own[-1]["name"],
                games=len(own),
                cs_per_min_15=_cs(own),
                league_cs_per_min_15=_cs(base),
                levels=levels.of(role, own),
            )
        )
    return out


def outer_plates(mine: list[Row], league: list[Row]) -> OuterPlates:
    base = line(mine, league, "outer_plates", K["plates"], total=len(mine))
    return OuterPlates(
        plates_per_game=base.team, league_plates_per_game=base.league, games=base.games
    )


def control_wards(mine: list[Row], league: list[Row]) -> ControlWards:
    base = line(mine, league, "bought_pm", K["bought"], total=len(mine))
    return ControlWards(buys_per_min=base.team, league_buys_per_min=base.league, games=base.games)


LADDER = (5, 10, 15, 20, 25, 30)


type Leads = dict[tuple[int, str], dict[int, float]]


def _lead_mean(rows: list[Row], leads: Leads, minute: int) -> tuple[list[float], float | None]:
    values = [
        v for r in rows if (v := leads.get((r["game"], r["team"]), {}).get(minute)) is not None
    ]
    return values, mean_of(values, 1)


def ladder(mine: list[Row], league: list[Row], leads: Leads) -> list[LadderStep]:
    out = []
    for minute in LADDER:
        own, gold = _lead_mean(mine, leads, minute)
        _, base = _lead_mean(league, leads, minute)
        out.append(
            LadderStep(
                minute=minute,
                gold_diff=gold,
                league_gold_diff=base,
                games=Share(count=len(own), total=len(mine)),
            )
        )
    return out


def won_when(mine: list[Row]) -> list[WonShare]:
    lead = [r for r in mine if r["gd15"] is not None]
    found = {
        WonWhen.ahead_15: [r for r in lead if r["gd15"] > 0],
        WonWhen.behind_15: [r for r in lead if r["gd15"] < 0],
        WonWhen.under_25: [r for r in mine if r["minutes"] < SHORT],
        WonWhen.from_25_to_35: [r for r in mine if SHORT <= r["minutes"] <= LONG],
        WonWhen.over_35: [r for r in mine if r["minutes"] > LONG],
    }
    return [
        WonShare(when=when, won=Share(count=sum(r["win"] for r in rows), total=len(rows)))
        for when, rows in found.items()
    ]


def build(store: Store, team: str, window: str, part: Part = WHOLE) -> EconomyOut | None:
    s = Scope(store, team, window, part)
    if s.last is None or not s.mine:
        return None
    seats = detail_player_rows(store, window)
    five = current(store, team, window)
    own = [p for p in _in(seats, s.mine) if p["team"] == team]
    return EconomyOut(
        gd15=gd15(s.mine),
        ladder=ladder(s.mine, s.league, gold_leads(store, LADDER)),
        control_wards=control_wards(s.mine, s.league),
        outer_plates=outer_plates(s.mine, s.league),
        won_when=won_when(s.mine),
        roles=lanes(_in(seats, s.rows), s.mine, team, five),
        players=players(own, _in(seats, s.league), five, Levels(store, team, window)),
    )


def cut(out: EconomyOut, player: str | None, role: Role | None) -> EconomyOut:
    lines = [
        p for p in out.players if (not player or p.name == player) and (not role or p.role == role)
    ]
    if not (player or role):
        return out
    if player:
        kept = {p.role for p in lines}
        roles = [r for r in out.roles if r.role in kept]
    else:
        roles = [r for r in out.roles if not role or r.role == role]
    return out.model_copy(
        update={
            "players": lines,
            "roles": roles,
            "gd15": None,
            "ladder": [],
            "control_wards": None,
            "outer_plates": None,
            "won_when": [],
        }
    )
