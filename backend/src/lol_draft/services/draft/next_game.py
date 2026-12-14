from typing import TYPE_CHECKING

from lol_draft.core.draft import ROLES
from lol_draft.schemas.enums import Role
from lol_draft.schemas.ledger import NextPick

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.services.draft.counts import DraftCounts

SHORTLIST = 10
SHORT_LEFT = 1  # a player with this many open pool champions or fewer is short
INSTEAD = 3  # picks named when a champion of the player's pool is gone


# the champions a player is likeliest to pick in a role among those still open: the draft board's
# own pick rate (the league's role picks of the last 60 games plus the player's decayed games);
# one rule, served by the ledger and scored by `lol-draft evaluate`
def open_picks(
    counts: DraftCounts, player: str, role: str, gone: Iterable[str], size: int = SHORTLIST
) -> list[str]:
    rates = counts.player_rates(player, role, frozenset(gone))
    return sorted(rates, key=lambda c: (-rates[c], c))[:size]


# next game's lineup is taken to be the previous game's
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
