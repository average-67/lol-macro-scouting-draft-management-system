from typing import TYPE_CHECKING

from lol_draft.core.evidence import Rate
from lol_draft.schemas.enums import Unit

if TYPE_CHECKING:
    from lol_draft.services.rows import TeamGame


# a ban count carries the series its games fall in: a ban repeats inside a series, a pick cannot
def ban_rate(games: list[TeamGame], n: int) -> Rate:
    return Rate(x=len(games), n=n, unit=Unit.games, series_count=len({r.series for r in games}))


def pick_rate(games: list[TeamGame], n: int) -> Rate:
    return Rate(x=len(games), n=n, unit=Unit.games)
