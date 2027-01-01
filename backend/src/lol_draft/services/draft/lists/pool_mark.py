from typing import TYPE_CHECKING

from lol_draft.core.draft.pools import ROLES

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.services.draft.lists.counters import Counters


def team_pools(counts: Counters, team: str) -> dict[str, list[str]]:
    found = counts.team_champions(team, "comfort")
    return {p: found.get(p, []) for p in counts.lineup(team).values()}


def pool_owner(
    counts: Counters, team: str, champion: str, roles: Iterable[str | None] = ROLES
) -> tuple[str, str] | None:
    lineup, pools = counts.lineup(team), team_pools(counts, team)
    for role in roles:
        if role in lineup and champion in pools[lineup[role]]:
            return role, lineup[role]
    return None
