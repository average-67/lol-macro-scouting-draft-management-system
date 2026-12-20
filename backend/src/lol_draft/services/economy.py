from collections import Counter
from dataclasses import replace
from statistics import fmean
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import Share
from lol_draft.core.part import WHOLE, Part
from lol_draft.core.stats import MIN_MEAN, shrink_mean
from lol_draft.dao.build_reads import detail_player_rows, gold_leads
from lol_draft.schemas.economy import (
    ControlWards,
    EconomyOut,
    Gd15,
    LadderStep,
    OuterPlates,
    PlayerLine,
    RoleLane,
)
from lol_draft.schemas.enums import Role, Trend
from lol_draft.services.objectives import K, Mean, Scope, line

if TYPE_CHECKING:
    from sqlalchemy import Connection

type Row = dict[str, Any]

GD15_WORD_GOLD = 500
GD15_WORD_GAMES = 10
K_CS = 17
CS_OFF = 0.5  # macro test: a player's CS line is shown 0.5+ off the role's league


def gd15_mean(mine: list[Row], league: list[Row]) -> Mean:
    base = line(mine, league, "gd15", K["gd15"], total=len(mine))
    # a gold lead is zero-sum: the league mean is 0
    shrunk = round(shrink_mean(base.team, base.games.count, 0.0, K["gd15"]), 4)
    return replace(base, league=0.0, shrunk=shrunk)


# ahead or behind: 10+ games and over 500 gold shrunk toward 0, else even (the gd15 flag)
def trend_of(gold_at_15: float, games: int) -> Trend:
    shrunk = shrink_mean(gold_at_15, games, 0.0, K["gd15"])
    if games >= GD15_WORD_GAMES and abs(round(shrunk, 4)) > GD15_WORD_GOLD:
        return Trend.ahead if shrunk > 0 else Trend.behind
    return Trend.even


def gd15_trend(mine: list[Row], league: list[Row]) -> Trend:
    base = gd15_mean(mine, league)
    return trend_of(base.team, base.games.count)


def gd15(mine: list[Row], league: list[Row]) -> Gd15:
    base = gd15_mean(mine, league)
    known = [r["gd15"] for r in mine if r["gd15"] is not None]
    return Gd15(
        gold_at_15=base.team,
        ahead_in=Share(count=sum(v > 0 for v in known), total=len(known)),
        games=base.games,
    )


def _in(seats: list[Row], rows: list[Row]) -> list[Row]:
    keys = {(r["game"], r["team"]) for r in rows}
    return [p for p in seats if p["role"] and (p["game"], p["team"]) in keys]


# a substitute can leave two players on one role in a game: such pairs say nothing
def lanes(seats: list[Row], mine: list[Row], team: str) -> list[RoleLane]:
    counts = Counter((p["game"], p["team"], p["role"]) for p in seats)
    lane: dict[tuple[str, str], list[Row]] = {}  # (game, role) -> its single-seat players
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
            and p["gold_15"] is not None
            and o["gold_15"] is not None
        ]
        gd = round(fmean(diffs), 1) if len(diffs) >= MIN_MEAN else None
        out.append(RoleLane(role=Role(role), gold_diff_15=gd, games=len(diffs)))
    return out


def _cs(rows: list[Row]) -> float | None:
    values = [r["cs_15"] for r in rows if r["cs_15"] is not None and r["cs_15"] == r["cs_15"]]
    return round(fmean(values), 2) if len(values) >= MIN_MEAN else None


def players(mine: list[Row], league: list[Row], team: str) -> list[PlayerLine]:
    out = []
    for role in ROLES:
        in_role = [p for p in mine if p["team"] == team and p["role"] == role]
        if not in_role:
            continue
        counts = Counter((p["player"], p["name"]) for p in in_role)
        (pid, name), _ = min(counts.items(), key=lambda kv: (-kv[1], kv[0][1] or ""))
        own = [p for p in in_role if p["player"] == pid]
        base = [p for p in league if p["role"] == role]
        out.append(
            PlayerLine(
                role=Role(role),
                name=name,
                games=len(own),
                cs_per_min_15=_cs(own),
                league_cs_per_min_15=_cs(base),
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


# the team_checkpoints minutes; the lead is zero-sum, so the league's mean sits near 0
LADDER = range(5, 31, 5)


type Leads = dict[tuple[str, str], dict[int, float]]


def _lead_mean(rows: list[Row], leads: Leads, minute: int) -> tuple[list[float], float | None]:
    values = [
        v for r in rows if (v := leads.get((r["game"], r["team"]), {}).get(minute)) is not None
    ]
    return values, round(fmean(values), 1) if len(values) >= MIN_MEAN else None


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


def build(conn: Connection, team: str, window: str, part: Part = WHOLE) -> EconomyOut | None:
    s = Scope(conn, team, window, part)
    if s.last is None or not s.mine:
        return None
    seats = detail_player_rows(conn, window)
    return EconomyOut(
        gd15=gd15(s.mine, s.league),
        ladder=ladder(s.mine, s.league, gold_leads(conn, window)),
        control_wards=control_wards(s.mine, s.league),
        outer_plates=outer_plates(s.mine, s.league),
        roles=lanes(_in(seats, s.rows), s.mine, team),
        players=players(_in(seats, s.mine), _in(seats, s.league), team),
    )


# a row-subset of the stored answer: `roles` and `players` are cut; the team's gold lead and outer
# plates, the ladder and the Control Ward buys cannot be, so they come back null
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
        }
    )
