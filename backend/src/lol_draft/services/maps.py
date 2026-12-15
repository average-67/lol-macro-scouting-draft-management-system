from collections import Counter
from functools import cache
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence
from lol_draft.core.maps import GRIDS, PHASES
from lol_draft.core.rules import SERVED
from lol_draft.dao.build_reads import SpotCounts, TeamSpots, spot_counts, team_rows, team_spots
from lol_draft.dao.run_cache import per_run
from lol_draft.schemas.enums import CheckKey, MapKind, MapPhase, Side
from lol_draft.schemas.maps import Frame, MapLayer, MapOut, MinuteCount, PhaseEntry

if TYPE_CHECKING:
    from sqlalchemy import Connection

SIDES = [s.value for s in Side]


def phase_of(t: int) -> MapPhase:
    return next(p for p, (_, end) in PHASES.items() if end is None or t < end)


# Cells per phase and for the whole game, every cell with a spot.
def _kept(counts: SpotCounts) -> dict[MapPhase | None, dict[tuple[int, int], int]]:
    whole: Counter[tuple[int, int]] = Counter()
    for (_, cell, side), n in counts.items():
        whole[cell, side] += n
    out: dict[MapPhase | None, dict[tuple[int, int], int]] = {None: dict(whole)}
    for p in PHASES:
        out[p] = {(c, sd): n for (q, c, sd), n in counts.items() if q == p}
    return out


def _layer(cells: dict[tuple[int, int], int], grid: int) -> MapLayer:
    rows = [[c, sd, n] for (c, sd), n in sorted(cells.items())]
    cols, rows_ = [r[0] % grid for r in rows], [r[0] // grid for r in rows]
    return MapLayer(
        u=[(c + 0.5) / grid for c in cols],
        v=[(r + 0.5) / grid for r in rows_],
        grid=grid,
        frame=Frame(grid=grid),
        columns=["cell", "side", "count"],
        rows=rows,
        names={"side": SIDES},
    )


def layers(counts: SpotCounts, kind: MapKind) -> dict[MapPhase | None, MapLayer]:
    return {p: _layer(cells, GRIDS[kind]) for p, cells in _kept(counts).items()}


# every team of the same leagues shares this league view of the window
@per_run
@cache
def league_layers(
    conn: Connection, window: str, kind: MapKind, leagues: frozenset[str]
) -> dict[MapPhase | None, MapLayer]:
    return layers(spot_counts(conn, window, kind, None, sorted(leagues)), kind)


# the team's spots per minute of the game
def _minutes(spots: TeamSpots) -> list[MinuteCount]:
    return [MinuteCount(minute=m, spots=n) for m, n, _ in spots.per_minute]


def build_phases(
    conn: Connection, team: str, window: str, kind: MapKind
) -> dict[MapPhase | None, MapOut] | None:
    rows = team_rows(conn, window)
    leagues = {r["league"] for r in rows if r["team"] == team}
    if not leagues:
        return None
    spots = team_spots(conn, window, kind, team)
    own = layers(spots.counts, kind)
    league = league_layers(conn, window, kind, frozenset(leagues))
    minutes = _minutes(spots)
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
            evidence=SERVED[CheckKey.maps_wards] if kind == MapKind.wards else Evidence.history,
            test=CheckKey.maps_wards if kind == MapKind.wards else None,
            phases=phases,
            minutes=minutes,
        )
        for p in own
    }


def build(conn: Connection, team: str, window: str, kind: MapKind) -> MapOut | None:
    found = build_phases(conn, team, window, kind)
    return found[None] if found else None
