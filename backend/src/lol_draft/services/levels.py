from functools import cache
from statistics import median
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import Share
from lol_draft.core.stats import MIN_MEAN
from lol_draft.dao.run_cache import per_run
from lol_draft.schemas.common import LevelClock
from lol_draft.services.builds import LEVELS, build_rows, league_builds

if TYPE_CHECKING:
    from sqlalchemy import Connection

type Row = dict[str, Any]


def _clock(rows: list[Row], level: int) -> float | None:
    clocks = [c for r in rows if (c := r[f"level_{level}"]) is not None]
    return median(clocks) if len(clocks) >= MIN_MEAN else None


# (role, level) -> the league's clock; the sides and games of a team's answers share it
@per_run
@cache
def _league(conn: Connection, window: str, team: str) -> dict[tuple[str, int], float | None]:
    by_role: dict[str, list[Row]] = {role: [] for role in ROLES}
    for r in league_builds(conn, window, team):
        if r["role"]:
            by_role[r["role"]].append(r)
    return {(role, n): _clock(rows, n) for role, rows in by_role.items() for n in LEVELS}


class Levels:
    """When the players of a team reached level 6, 11 and 16, beside the league in the role."""

    def __init__(self, conn: Connection, team: str, window: str) -> None:
        self.rows = build_rows(conn, window)
        self.league = _league(conn, window, team)

    # `games`: the player's rows in scope
    def of(self, role: str, games: list[Row]) -> list[LevelClock]:
        mine = [b for r in games if (b := self.rows.get((r["game"], r["player"])))]
        if not mine:
            return []
        return [
            LevelClock(
                level=n,
                clock=_clock(mine, n),
                league_clock=self.league[role, n],
                games=Share(count=sum(r[f"level_{n}"] is not None for r in mine), total=len(mine)),
            )
            for n in LEVELS
        ]
