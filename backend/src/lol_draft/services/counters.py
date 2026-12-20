from typing import TYPE_CHECKING

from lol_draft.core.evidence import Share

if TYPE_CHECKING:
    from lol_draft.services.rows import TeamGame


# a ban count carries the series its games fall in: a ban repeats inside a series, a pick cannot
def ban_rate(games: list[TeamGame], n: int) -> Share:
    return Share(count=len(games), total=n)


def pick_rate(games: list[TeamGame], n: int) -> Share:
    return Share(count=len(games), total=n)
