# The rows the reads keep: the configured sources, from the first day on.

from typing import TYPE_CHECKING

from sqlalchemy import and_, true

from lol_draft.core.settings import GRID as GRID_SOURCE
from lol_draft.dao import run_cache

if TYPE_CHECKING:
    from datetime import date

    from sqlalchemy import ColumnElement, FromClause


# Sources that carry the in-game detail (event feed: objectives, wards, vision, gold, creep score).
# Open Access has results, minutes, drafts and net worth only, so a detail feature counts these
# games alone, in its numerator and its denominator.
DETAIL_SOURCES = (GRID_SOURCE,)


# The rows the reads below keep: the build database may hold more than the GRID starter data
# (`source` of each row) and games from before `since`; the export and the evaluation read only
# what `use` was given. `pages` says whose teams get team pages (`core/game.py`; empty:
# every team).
class Sources:
    chosen: tuple[str, ...] = (GRID_SOURCE,)
    since: date | None = None
    pages: tuple[str, ...] = ()

    @classmethod
    def use(
        cls,
        sources: tuple[str, ...],
        since: date | None = None,
        pages: tuple[str, ...] = (),
    ) -> None:
        cls.chosen, cls.since, cls.pages = sources, since, pages
        run_cache.clear()

    # a table without a start time (the objective and ward rows) is always read through its game
    @classmethod
    def of(cls, table: FromClause) -> ColumnElement[bool]:
        return and_(table.c.source.in_(cls.chosen), cls.dated(table))

    # the same, for the sources with in-game detail only
    @classmethod
    def detail(cls, table: FromClause) -> ColumnElement[bool]:
        kept = [s for s in cls.chosen if s in DETAIL_SOURCES]
        return and_(table.c.source.in_(kept), cls.dated(table))

    @classmethod
    def dated(cls, table: FromClause) -> ColumnElement[bool]:
        if cls.since is None or "started_at" not in table.c:
            return true()
        return table.c.started_at >= cls.since
