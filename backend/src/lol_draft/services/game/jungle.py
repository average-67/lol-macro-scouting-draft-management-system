from typing import TYPE_CHECKING, Any

from lol_draft.core.numbers.evidence import Share
from lol_draft.core.windows import ALL
from lol_draft.dao.reads.seats import detail_team_rows
from lol_draft.schemas.enums import Side
from lol_draft.schemas.game.jungle import BySide, Jungle
from lol_draft.services.matches.rows import latest_home, league_rows

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

type Row = dict[str, Any]


def _rate(
    rows: list[Row],
    *,
    column: str = "jungle_top_start",
    value: object = True,
) -> Share:
    return Share(count=sum(r[column] == value for r in rows), total=len(rows))


def _known(store: Store, window: str) -> list[Row]:
    return [r for r in detail_team_rows(store, window) if r["jungle_top_start"] is not None]


def build(store: Store, team: str, window: str) -> Jungle | None:
    mine = [r for r in _known(store, window) if r["team"] == team]
    if not mine:
        return None
    last = latest_home(mine)
    rows = _known(store, str(last["season"] or ALL))
    split = [r for r in rows if r["event"] == last["event"]]
    others = league_rows(split, team)
    cell = [r for r in rows if r["league"] == last["league"] and r["season"] == last["season"]]
    return Jungle(
        split=last["event"],
        league=BySide(**{s: _rate([r for r in others if r["side"] == s]) for s in Side}),
        team=_rate([r for r in cell if r["team"] == team]),
    )
