from collections import Counter, defaultdict
from typing import TYPE_CHECKING, Any

from lol_draft.services.draft.lists.scoring import SHOWN

if TYPE_CHECKING:
    from collections.abc import Collection

    from lol_draft.services.draft.lists.counts import DraftCounts


def any_role_list(
    counts: DraftCounts, team: str, roles: Collection[str], gone: Collection[str]
) -> list[str]:
    score: dict[str, float] = defaultdict(float)
    for role in roles:
        for champion, n in counts.role_meta().get(role, Counter()).items():
            score[champion] += n / counts.games()
    for phase in (1, 2):
        found, games = counts.team_picks_in(team, phase)
        for (champion, role), n in found.items():
            if role in roles:
                score[champion] += n / games
    usual = sorted(score, key=lambda c: (-score[c], c))
    return [c for c in usual if c not in gone][:SHOWN]


_ORDERS: list[Any] = [None, {}]


def _orders(counts: DraftCounts) -> dict[tuple, list[str]]:
    if _ORDERS[0] is not counts:
        _ORDERS[:] = [counts, {}]
    return _ORDERS[1]


def team_list(
    counts: DraftCounts, team: str, phase: int, role: str | None, gone: set[str]
) -> list[str]:
    orders = _orders(counts)
    if (key := ("team", team, phase, role)) not in orders:
        if role:
            own: Counter[str] = Counter()
            for ph in (1, 2):
                found, _ = counts.team_picks_in(team, ph)
                own.update({c: k for (c, r), k in found.items() if r == role})
            league = counts.role_meta().get(role, Counter())
        else:
            own, _ = counts.team_bans_in(team, phase)
            league = counts.league_bans(phase)
        orders[key] = sorted({*own, *league}, key=lambda c: (-own[c], -league[c], c))
    return [c for c in orders[key] if c not in gone][:SHOWN]


def league_list(
    counts: DraftCounts, kind: str, phase: int, role: str | None, gone: set[str]
) -> list[str]:
    orders = _orders(counts)
    if (key := ("league", kind, phase, role)) not in orders:
        if kind == "pick":
            c = (
                counts.role_meta().get(role or "", Counter())
                if role
                else sum(counts.role_meta().values(), Counter())
            )
        else:
            c = counts.league_bans(phase)
        orders[key] = [x for x, _ in c.most_common()]
    return [x for x in orders[key] if x not in gone][:SHOWN]
