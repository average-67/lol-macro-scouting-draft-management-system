from typing import TYPE_CHECKING, Any

from lol_draft.core.evidence import Rate
from lol_draft.dao.build_reads import team_rows
from lol_draft.schemas.enums import Side, Unit
from lol_draft.schemas.jungle import BySide, FollowUp, JungleOut
from lol_draft.services.rows import latest_home

if TYPE_CHECKING:
    from sqlalchemy import Connection

type Row = dict[str, Any]


def _rate(
    rows: list[Row],
    *,
    column: str = "jungle_top_start",
    value: object = True,
    unit: Unit = Unit.team_games,
) -> Rate:
    return Rate(x=sum(r[column] == value for r in rows), n=len(rows), unit=unit).with_game_samples(
        len({r["game"] for r in rows})
    )


def _known(conn: Connection, window: str) -> list[Row]:
    return [r for r in team_rows(conn, window) if r["jungle_top_start"] is not None]


# A split-only team share is never a habit (25 jungle test), so read the whole season.
def build(conn: Connection, team: str, window: str) -> JungleOut | None:
    mine = [r for r in _known(conn, window) if r["team"] == team]
    if not mine:
        return None
    last = latest_home(mine)
    rows = _known(conn, str(last["season"]))
    split = [r for r in rows if r["split"] == last["split"]]
    cell = [r for r in rows if r["league"] == last["league"] and r["season"] == last["season"]]
    scuttle = [r for r in cell if r["scuttle_side"] is not None]
    return JungleOut(
        split=last["split"],
        league=BySide(**{s: _rate([r for r in split if r["side"] == s]) for s in Side}),
        team=_rate([r for r in cell if r["team"] == team], unit=Unit.games),
        follow_up=FollowUp(
            top_start=_rate(
                [r for r in scuttle if r["jungle_top_start"]], column="scuttle_side", value="bot"
            ),
            bottom_start=_rate(
                [r for r in scuttle if not r["jungle_top_start"]],
                column="scuttle_side",
                value="top",
            ),
        ),
    )
