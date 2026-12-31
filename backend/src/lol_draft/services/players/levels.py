from typing import TYPE_CHECKING, Any

from lol_draft.core.draft.pools import ROLES
from lol_draft.core.numbers.evidence import Share
from lol_draft.core.numbers.samples import median_of
from lol_draft.dao.store import kept
from lol_draft.schemas.common import LevelClock
from lol_draft.services.champions.builds import LEVELS, build_rows, league_builds

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

type Row = dict[str, Any]


def _clock(rows: list[Row], level: int) -> float | None:
    clocks = [c for r in rows if (c := r[f"level_{level}"]) is not None]
    return median_of(clocks)


@kept
def _league(store: Store, window: str, team: str) -> dict[tuple[str, int], float | None]:
    by_role: dict[str, list[Row]] = {role: [] for role in ROLES}
    for r in league_builds(store, window, team):
        if r["role"]:
            by_role[r["role"]].append(r)
    return {(role, n): _clock(rows, n) for role, rows in by_role.items() for n in LEVELS}


class Levels:
    def __init__(self, store: Store, team: str, window: str) -> None:
        self.rows = build_rows(store, window)
        self.league = _league(store, window, team)

    def of(self, role: str, games: list[Row]) -> list[LevelClock]:
        mine = [b for r in games if (b := self.rows.get((r["game"], r["player"])))]
        if not mine:
            return []
        return [
            LevelClock(
                level=n,
                clock_s=_clock(mine, n),
                league_clock_s=self.league[role, n],
                games=Share(count=sum(r[f"level_{n}"] is not None for r in mine), total=len(mine)),
            )
            for n in LEVELS
        ]
