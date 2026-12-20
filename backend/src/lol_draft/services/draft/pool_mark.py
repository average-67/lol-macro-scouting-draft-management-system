from typing import TYPE_CHECKING

from lol_draft.core.draft import ROLES

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.dao.counters import CounterDao


# player -> the champions of his decayed pool (half-life 20, score 1.5): the pool the ledger's
# `comfort_left` and `instead` use and `lol-draft evaluate` scores as `instead_in_list`
def team_pools(counts: CounterDao, team: str) -> dict[str, list[str]]:
    found = counts.team_champions(team, "comfort")
    return {p: found.get(p, []) for p in counts.lineup(team).values()}


# (role, player) of the first of `roles` whose current player has the champion in his pool
def pool_owner(
    counts: CounterDao, team: str, champion: str, roles: Iterable[str | None] = ROLES
) -> tuple[str, str] | None:
    lineup, pools = counts.lineup(team), team_pools(counts, team)
    for role in roles:
        if role in lineup and champion in pools[lineup[role]]:
            return role, lineup[role]
    return None
