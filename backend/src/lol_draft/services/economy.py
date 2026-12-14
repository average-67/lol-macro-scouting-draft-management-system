from collections import Counter
from statistics import fmean
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import Evidence, Rate
from lol_draft.core.floor import MIN_GAMES
from lol_draft.core.part import WHOLE, Part
from lol_draft.core.rules import SERVED
from lol_draft.core.stats import shrink_mean
from lol_draft.dao.build_reads import player_rows
from lol_draft.schemas.economy import (
    Ahead,
    EconomyOut,
    GoldCurve,
    OuterPlates,
    PlayerLine,
    RoleAverage,
    RoleLane,
)
from lol_draft.schemas.enums import CheckKey, Role, Trend, Unit
from lol_draft.services.objectives import K, Scope, line

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from lol_draft.schemas.objectives import MacroLine

type Row = dict[str, Any]

GD15_WORD_GOLD = 500
GD15_WORD_GAMES = 10
# 2026-12-04 macro test: CS at 15 repeats from one tournament to the next (r 0.43, 387 pairs)
K_CS = 17
CS_OFF = 0.5  # macro test: a player's CS line is shown 0.5+ off the role's league


def gd15(mine: list[Row], league: list[Row]) -> MacroLine:
    base = line(mine, league, "gd15", K["gd15"], total=len(mine))
    # a gold lead is zero-sum: the league mean is 0
    shrunk = round(shrink_mean(base.team, base.games.x, 0.0, K["gd15"]), 4)
    trend = Trend.even
    if base.games.x >= GD15_WORD_GAMES and abs(shrunk) > GD15_WORD_GOLD:
        trend = Trend.ahead if shrunk > 0 else Trend.behind
    return base.model_copy(update={"league": 0.0, "shrunk": shrunk, "trend": trend})


def gold(mine: list[Row]) -> GoldCurve:
    games = [(g, w) for r in mine if (g := r["gold_lead"]) for w in [r["win"]]]
    width = max((len(g) for g, _ in games), default=0)

    def at(m: int, *, keep: bool | None = None) -> list[float]:
        return [g[m] for g, w in games if len(g) > m and (keep is None or w == keep)]

    width = next((m for m in range(width) if len(at(m)) < MIN_GAMES), width)
    wins, losses, win_games, loss_games = [], [], [], []
    for m in range(width):
        won, lost = at(m, keep=True), at(m, keep=False)
        # The overall mean and either split would reveal the other by subtraction.
        show = min(len(won), len(lost)) >= MIN_GAMES
        win_games.append(len(won))
        loss_games.append(len(lost))
        wins.append(round(fmean(won), 1) if show else None)
        losses.append(round(fmean(lost), 1) if show else None)

    # lead[m - 1] is minute m (the feed starts at minute 1)
    def ahead(minute: int) -> Rate:
        values = at(minute - 1)
        return Rate(x=sum(v > 0 for v in values), n=len(values), unit=Unit.games)

    return GoldCurve(
        lead=[round(fmean(at(m)), 1) for m in range(width)],
        games=[len(at(m)) for m in range(width)],
        win_games=win_games,
        loss_games=loss_games,
        wins=wins,
        losses=losses,
        ahead=Ahead(at_15=ahead(15), at_20=ahead(20)),
    )


CLOSING_LEAD = 2000  # the league fact `closing`: ahead by this much at 15:00
LEAD_MINUTE = 15


def closes_when_ahead(mine: list[Row]) -> Rate:
    ahead = [
        r
        for r in mine
        if r["gold_lead"]
        and len(r["gold_lead"]) >= LEAD_MINUTE
        and r["gold_lead"][LEAD_MINUTE - 1] >= CLOSING_LEAD
    ]
    return Rate(x=sum(bool(r["win"]) for r in ahead), n=len(ahead), unit=Unit.games)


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
        gd = round(fmean(diffs), 1) if len(diffs) >= MIN_GAMES else None
        out.append(RoleLane(role=Role(role), gd15=gd, games=len(diffs)))
    return out


def _cs(rows: list[Row]) -> float | None:
    values = [r["cs_15"] for r in rows if r["cs_15"] is not None and r["cs_15"] == r["cs_15"]]
    return round(fmean(values), 2) if len(values) >= MIN_GAMES else None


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
        cs = line(own, base, "cs_15", K_CS, total=len(own))
        out.append(
            PlayerLine(
                role=Role(role),
                name=name,
                games=len(own),
                cs_min=_cs(own),
                league=RoleAverage(cs_min=_cs(base)),
                line=cs,
                evidence=Evidence.repeats
                if abs(cs.shrunk - cs.league) >= CS_OFF
                else Evidence.history,
                test=CheckKey.macro_cs15,
            )
        )
    return out


def build(conn: Connection, team: str, window: str, part: Part = WHOLE) -> EconomyOut | None:
    s = Scope(conn, team, window, part)
    if s.last is None or not s.mine:
        return None
    seats = player_rows(conn, window)
    return EconomyOut(
        gd15=gd15(s.mine, s.league),
        gold=gold(s.mine),
        closes_when_ahead=closes_when_ahead(s.mine),
        outer_plates=OuterPlates(
            evidence=SERVED[CheckKey.macro_outer_plates],
            test=CheckKey.macro_outer_plates,
            line=line(s.mine, s.league, "outer_plates", K["plates"], total=len(s.mine)),
        ),
        roles=lanes(_in(seats, s.rows), s.mine, team),
        players=players(_in(seats, s.mine), _in(seats, s.league), team),
    )


# a row-subset of the stored answer: `roles` and `players` are cut; the team's gold lead, curve,
# closing record and outer plates cannot be, so they come back null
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
            "gold": None,
            "closes_when_ahead": None,
            "outer_plates": None,
        }
    )
