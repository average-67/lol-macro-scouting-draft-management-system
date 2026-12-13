from collections import Counter
from functools import cache
from typing import TYPE_CHECKING

from lol_draft.core.floor import GRID, MIN_CELL, keep_cell, keep_group
from lol_draft.dao.build_reads import PHASES, SpotCounts, spot_counts, spot_minutes, team_rows
from lol_draft.dao.build_schema import games, teams
from lol_draft.dao.run_cache import per_run
from lol_draft.schemas.enums import MapKind, MapPhase, Side
from lol_draft.schemas.maps import Frame, MapLayer, MapOut, MinuteCount, PhaseEntry

if TYPE_CHECKING:
    from sqlalchemy import ColumnElement, Connection

SIDES = [s.value for s in Side]


def phase_of(t: int) -> MapPhase:
    return next(p for p, (_, end) in PHASES.items() if end is None or t < end)


# Kept cells per phase and for the whole game. A whole-game cell minus its kept phase cells must
# not leave 1-7 spots (a hidden phase cell told by subtraction): the smallest kept phase cell
# hides until the rest is 0 or 8+.
def _kept(counts: SpotCounts) -> dict[MapPhase | None, dict[tuple[int, int], int]]:
    whole: Counter[tuple[int, int]] = Counter()
    for (_, cell, side), n in counts.items():
        whole[cell, side] += n
    out: dict[MapPhase | None, dict[tuple[int, int], int]] = {
        None: {k: n for k, n in whole.items() if keep_cell(n)}
    }
    for p in PHASES:
        out[p] = {(c, sd): n for (q, c, sd), n in counts.items() if q == p and keep_cell(n)}
    for key, n in out[None].items():
        shown = [p for p in PHASES if key in out[p]]
        while shown and 0 < n - sum(out[p][key] for p in shown) < MIN_CELL:
            smallest = min(shown, key=lambda p: out[p][key])
            del out[smallest][key]
            shown.remove(smallest)
    return out


def _layer(cells: dict[tuple[int, int], int]) -> MapLayer:
    rows = [[c, sd, n] for (c, sd), n in sorted(cells.items())]
    cols, rows_ = [r[0] % GRID for r in rows], [r[0] // GRID for r in rows]
    return MapLayer(
        u=[(c + 0.5) / GRID for c in cols],
        v=[(r + 0.5) / GRID for r in rows_],
        grid=GRID,
        frame=Frame(grid=GRID),
        columns=["cell", "side", "count"],
        rows=rows,
        names={"side": SIDES},
    )


def layers(
    conn: Connection, window: str, kind: MapKind, which: ColumnElement[bool]
) -> dict[MapPhase | None, MapLayer]:
    return {p: _layer(cells) for p, cells in _kept(spot_counts(conn, window, kind, which)).items()}


# every team of the same leagues shares this league view of the window
@per_run
@cache
def league_layers(
    conn: Connection, window: str, kind: MapKind, leagues: frozenset[str]
) -> dict[MapPhase | None, MapLayer]:
    return layers(conn, window, kind, games.c.league.in_(sorted(leagues)))


def layer(conn: Connection, window: str, kind: MapKind, which: ColumnElement[bool]) -> MapLayer:
    return layers(conn, window, kind, which)[None]


# the team's spots per minute of the game, a minute only from 2+ games; the phases with spots from
# 2+ games (their game counts stay unpublished: the window's games minus them could be one game)
def _minutes(
    conn: Connection, window: str, kind: MapKind, which: ColumnElement[bool]
) -> tuple[list[MinuteCount], dict[MapPhase, int]]:
    per_minute, per_phase = spot_minutes(conn, window, kind, which)
    minutes = [MinuteCount(minute=m, spots=n) for m, n, g in per_minute if keep_group(g)]
    played = {MapPhase(p): g for p, g in per_phase if keep_group(g)}
    return minutes, played


def build_phases(
    conn: Connection, team: str, window: str, kind: MapKind
) -> dict[MapPhase | None, MapOut] | None:
    rows = team_rows(conn, window)
    leagues = {r["league"] for r in rows if r["team"] == team}
    if not leagues:
        return None
    mine = teams.c.team == team
    own = layers(conn, window, kind, mine)
    league = league_layers(conn, window, kind, frozenset(leagues))
    minutes, played = _minutes(conn, window, kind, mine)
    for p in PHASES:
        if p not in played:  # a phase of one game shows nothing
            own[p] = _layer({})
    phases = [
        PhaseEntry(
            phase=p,
            from_s=start,
            to_s=end,
            spots=sum(m.spots for m in minutes if phase_of(m.minute * 60) == p),
            cells_kept=len(own[p].rows),
        )
        for p, (start, end) in PHASES.items()
    ]
    return {
        p: MapOut(
            team=own[p],
            league=league[p],
            games=sum(r["team"] == team for r in rows),
            league_games=sum(r["league"] in leagues for r in rows),
            estimated=kind == MapKind.wards,
            phases=phases,
            minutes=minutes,
        )
        for p in own
    }


def build(conn: Connection, team: str, window: str, kind: MapKind) -> MapOut | None:
    found = build_phases(conn, team, window, kind)
    return found[None] if found else None
