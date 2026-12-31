from typing import TYPE_CHECKING

from lol_draft.core.draft import ROLES
from lol_draft.schemas.enums import Role
from lol_draft.schemas.ledger import NextPick

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.services.draft.counts import DraftCounts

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
