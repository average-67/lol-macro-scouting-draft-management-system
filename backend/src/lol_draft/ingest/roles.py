import math
from collections import Counter
from typing import TYPE_CHECKING, Any

from lol_draft.ingest.metrics import forward_fill

if TYPE_CHECKING:
    from collections.abc import Callable

    from lol_draft.ingest.game import PlayerFeed
    from lol_draft.ingest.metrics import Sample

DUO_NEAR = 14870 / 10  # a tenth of the map's width
DUO_UNTIL_S = 600
TEAM_SIZE = 5


# Maymin's per-game rule (JQAS 17(1), appendix 2). Jungler: most early neutral monsters. Support:
# fewest early kills of the rest. Mid: most early kills weighted by time near the map centre. ADC:
# of the last two, the one more often within a tenth of the map of the support in the first 10
# minutes. Top: the last one.
def game_roles(team: list[PlayerFeed], positions: dict[str, list[Sample]]) -> dict[str, str]:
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


# (player, event) -> the role of most of his games in the event, a tie to the latest game
def vote(players: list[dict[str, Any]]) -> dict[tuple[str, str], str]:
    games: Counter[tuple[str, str, str]] = Counter()
    last: dict[tuple[str, str, str], Any] = {}
    for p in players:
        if p["game_role"] is not None:
            key = (p["player"], p["event"], p["game_role"])
            games[key] += 1
            last[key] = max(last.get(key, p["started_at"]), p["started_at"])
    roles = {}
    # ascending, so the role with the most games, then the latest, is written last
    for player, event, role in sorted(games, key=lambda k: (games[k], last[k])):
        roles[player, event] = role
    return roles
