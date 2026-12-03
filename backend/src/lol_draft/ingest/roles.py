import math
from collections.abc import Callable

import polars as pl

from lol_draft.ingest.feed import PlayerFeed, Sample, forward_fill

DUO_NEAR = 14870 / 10  # a tenth of the map's width
DUO_UNTIL_S = 600
TEAM_SIZE = 5


def game_roles(team: list[PlayerFeed], positions: dict[str, list[Sample]]) -> dict[str, str]:
    """Maymin's per-game rule (JQAS 17(1), appendix 2) for one team of five.

    Jungler: most early neutral monsters. Support: fewest early kills of the rest. Mid: most
    early kills weighted by time near the map centre. ADC: of the last two, the one more often
    within a tenth of the map of the support in the first 10 minutes. Top: the last one.
    """
    if len({p.player for p in team}) != TEAM_SIZE:
        return {}
    left = list(team)
    jungler = max(left, key=lambda p: p.neutral_early)
    left.remove(jungler)
    support = min(left, key=lambda p: p.minions_early + p.neutral_early)
    left.remove(support)
    mid = max(left, key=lambda p: (p.minions_early + p.neutral_early) * (p.centre_share or 0.0))
    left.remove(mid)
    near = _near_share(positions.get(support.player, []))
    adc = max(left, key=lambda p: near(positions.get(p.player, [])))
    left.remove(adc)
    return {
        jungler.player: "jungle",
        support.player: "support",
        mid.player: "mid",
        adc.player: "bot",
        left[0].player: "top",
    }


def _near_share(support: list[Sample]) -> Callable[[list[Sample]], float]:
    anchor = forward_fill(support, 0, DUO_UNTIL_S)

    def share(samples: list[Sample]) -> float:
        own = forward_fill(samples, 0, DUO_UNTIL_S)
        pairs = list(zip(own, anchor, strict=False))
        if not pairs:
            return 0.0
        return sum(1 for a, b in pairs if math.dist(a, b) <= DUO_NEAR) / len(pairs)

    return share


def vote(players: pl.DataFrame) -> pl.DataFrame:
    """Add `role`: the player's most common game role in the event; a tie goes to the latest."""
    counts = (
        players.drop_nulls("game_role")
        .group_by("player", "event", "game_role")
        .agg(games=pl.len(), last=pl.col("started_at").max())
        .sort("games", "last", descending=True)
        .group_by("player", "event", maintain_order=True)
        .agg(role=pl.col("game_role").first())
    )
    return players.join(counts, on=["player", "event"], how="left")
