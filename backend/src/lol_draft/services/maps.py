from collections import Counter
from functools import cache
from typing import TYPE_CHECKING, Any

from lol_draft.core.maps import GRIDS, PHASES, in_ward_gap
from lol_draft.dao.build_reads.positions import SpotCounts, TeamSpots, spot_counts, team_spots
from lol_draft.dao.build_reads.units import detail_team_rows
from lol_draft.dao.run_cache import per_run
from lol_draft.schemas.enums import MapKind, MapPhase, Side
from lol_draft.schemas.maps import Frame, MapLayer, MapOut, MinuteCount, PhaseEntry, SideGames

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


def _by_side(rows: list[dict[str, Any]]) -> SideGames:
    sides = Counter(r["side"] for r in rows)
    return SideGames(blue=sides[Side.blue], red=sides[Side.red])


def build_phases(
    conn: Connection, team: str, window: str, kind: MapKind
) -> dict[MapPhase | None, MapOut] | None:
    rows = detail_team_rows(conn, window)
    leagues = {r["league"] for r in rows if r["team"] == team}
    if not leagues:
        return None
    # a ward map leaves out the games of the months the placements were undercounted
    left = [r for r in rows if kind == MapKind.wards and in_ward_gap(r["started_at"])]
    rows = [r for r in rows if r not in left]
    mine = [r for r in rows if r["team"] == team]
    around = [r for r in rows if r["league"] in leagues]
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
            team_games=len(mine),
            team_side_games=_by_side(mine),
            league_games=len(around),
            league_side_games=_by_side(around),
            no_data_games=sum(r["team"] == team for r in left),
            no_data=bool(left) and not mine,
            phases=phases,
            minutes=minutes,
        )
        for p in own
    }


def build(conn: Connection, team: str, window: str, kind: MapKind) -> MapOut | None:
    found = build_phases(conn, team, window, kind)
    return found[None] if found else None
