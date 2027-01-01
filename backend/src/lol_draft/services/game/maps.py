from collections import Counter
from typing import TYPE_CHECKING, Any

from lol_draft.core.maps import GRIDS, PHASES, in_ward_gap
from lol_draft.dao.reads.seats import detail_team_rows
from lol_draft.dao.reads.spots import SpotCounts, TeamSpots, league_spots, team_spots
from lol_draft.dao.store import kept
from lol_draft.schemas.enums import MapKind, MapPhase, Side
from lol_draft.schemas.game.maps import Frame, MapLayer, MapOut, MinuteCount, PhaseEntry, SideGames

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

SIDES = [s.value for s in Side]


def phase_of(t: int) -> MapPhase:
    return next(p for p, (_, end) in PHASES.items() if end is None or t < end)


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


@kept
def league_layers(
    store: Store, window: str, kind: MapKind, leagues: frozenset[str]
) -> dict[MapPhase | None, MapLayer]:
    return layers(league_spots(store, window, kind, sorted(leagues)), kind)


def _minutes(spots: TeamSpots) -> list[MinuteCount]:
    return [MinuteCount(minute=m, spots=n) for m, n, _ in spots.per_minute]


def _by_side(rows: list[dict[str, Any]]) -> SideGames:
    sides = Counter(r["side"] for r in rows)
    return SideGames(blue=sides[Side.blue], red=sides[Side.red])


def build_phases(
    store: Store, team: str, window: str, kind: MapKind
) -> dict[MapPhase | None, MapOut] | None:
    rows = detail_team_rows(store, window)
    leagues = {r["league"] for r in rows if r["team"] == team}
    if not leagues:
        return None
    left = [r for r in rows if kind == MapKind.wards and in_ward_gap(r["started_at"])]
    rows = [r for r in rows if r not in left]
    mine = [r for r in rows if r["team"] == team]
    around = [r for r in rows if r["league"] in leagues]
    spots = team_spots(store, window, kind, team)
    own = layers(spots.counts, kind)
    league = league_layers(store, window, kind, frozenset(leagues))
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


def build(store: Store, team: str, window: str, kind: MapKind) -> MapOut | None:
    found = build_phases(store, team, window, kind)
    return found[None] if found else None
