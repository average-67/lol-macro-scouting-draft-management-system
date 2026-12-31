from dataclasses import replace
from typing import TYPE_CHECKING, Any

from lol_draft.dao.reads.games import tracked_teams
from lol_draft.services.draft.lists.counter_rows import draft_rows
from lol_draft.services.draft.lists.counters import Counters
from lol_draft.services.live.teams import goal_rows

if TYPE_CHECKING:
    from datetime import datetime

    from lol_draft.dao.store import Store
    from support.world import Side, World


def play(
    world: World,
    blue: Side,
    red: Side,
    when: datetime,
    event: str = "LEC - Spring 2026",
    **extra: Any,
) -> int:
    blue = replace(blue, bans=blue.bans or [f"BanB{i}" for i in range(5)])
    red = replace(red, bans=red.bans or [f"BanR{i}" for i in range(5)])
    year = event.rsplit(maxsplit=1)[-1]
    season = int(year) if year.isdigit() else None
    return world.game(blue, red, when=when, event=event, league="LEC", season=season, **extra)


def counters_of(store: Store) -> Counters:
    rows = draft_rows(store, tracked_teams(store))
    return Counters.from_rows(rows | {"team_goals": goal_rows(store)})
