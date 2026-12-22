from collections import defaultdict
from itertools import groupby
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Iterator, Sequence
    from datetime import datetime

    from lol_draft.services.rows import TeamGame


# `played` in start order, the rows that started together in one list: none is history for another.
# A game with no start time stands alone
def by_start(played: Sequence[TeamGame]) -> Iterator[list[TeamGame]]:
    for _, together in groupby(played, key=lambda r: r.at or r.game):
        yield list(together)


# `played` in start order; per event, the rows from before its first game that no earlier event
# was given, then the event's own rows: events overlap, so a row can be history late or never
def by_event(played: Sequence[TeamGame]) -> Iterator[tuple[Sequence[TeamGame], list[TeamGame]]]:
    dated = [(r.at, r) for r in played if r.at is not None]
    events: dict[str, list[TeamGame]] = defaultdict(list)
    first: dict[str, datetime] = {}
    for at, r in dated:
        events[r.event].append(r)
        first.setdefault(r.event, at)
    seen = 0
    for event in sorted(events, key=lambda e: (first[e], e)):
        start = seen
        while seen < len(dated) and dated[seen][0] < first[event]:
            seen += 1
        yield [r for _, r in dated[start:seen]], events[event]
