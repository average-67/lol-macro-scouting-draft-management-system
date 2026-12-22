from typing import TYPE_CHECKING, Any

from lol_draft.core.evidence import Share
from lol_draft.core.windows import ALL
from lol_draft.dao.build_reads.units import detail_team_rows
from lol_draft.schemas.enums import Side
from lol_draft.schemas.jungle import BySide, Jungle
from lol_draft.services.rows import latest_home, league_rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

type Row = dict[str, Any]


def _rate(
    rows: list[Row],
    *,
    column: str = "jungle_top_start",
    value: object = True,
) -> Share:
    return Share(count=sum(r[column] == value for r in rows), total=len(rows))


def _known(conn: Connection, window: str) -> list[Row]:
    return [r for r in detail_team_rows(conn, window) if r["jungle_top_start"] is not None]


# A split-only team share is never a habit (25 jungle test), so read the whole season.
def build(conn: Connection, team: str, window: str) -> Jungle | None:
    mine = [r for r in _known(conn, window) if r["team"] == team]
    if not mine:
        return None
    last = latest_home(mine)
    rows = _known(conn, str(last["season"] or ALL))
    split = [r for r in rows if r["split"] == last["split"]]
    others = league_rows(split, team)
    cell = [r for r in rows if r["league"] == last["league"] and r["season"] == last["season"]]
    return Jungle(
        split=last["split"],
        league=BySide(**{s: _rate([r for r in others if r["side"] == s]) for s in Side}),
        team=_rate([r for r in cell if r["team"] == team]),
    )
