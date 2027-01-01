from typing import TYPE_CHECKING

from lol_draft.core.draft.pools import ROLES
from lol_draft.schemas.draft.ledger import NextPick
from lol_draft.schemas.enums import Role

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.services.draft.lists.counts import DraftCounts

SHORTLIST = 10
INSTEAD = 3


def open_picks(
    counts: DraftCounts, player: str, role: str, gone: Iterable[str], size: int = SHORTLIST
) -> list[str]:
    rates = counts.player_rates(player, role, frozenset(gone))
    return sorted(rates, key=lambda c: (-rates[c], c))[:size]


def next_game(counts: DraftCounts, lineup: dict[str, str], locked: set[str]) -> list[NextPick]:
    return [
        NextPick(
            role=Role(role),
            player=lineup[role],
            champions=open_picks(counts, lineup[role], role, locked),
        )
        for role in ROLES
        if role in lineup
    ]
