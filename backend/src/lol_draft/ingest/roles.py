import math
from collections import Counter, defaultdict
from itertools import groupby
from typing import TYPE_CHECKING, Any

from lol_draft.ingest.metrics import forward_fill

if TYPE_CHECKING:
    from collections.abc import Callable

    from lol_draft.ingest.metrics import Sample
    from lol_draft.ingest.rows import PlayerFeed

DUO_NEAR = 14870 / 10  # a tenth of the map's width
DUO_UNTIL_S = 600
TEAM_SIZE = 5


# Maymin's per-game role rule (JQAS 17(1), appendix 2).
def game_roles(team: list[PlayerFeed], positions: dict[str, list[Sample]]) -> dict[str, str]:
    left = [p for p in team if p.champion]  # a sixth listed player sat the game out
    if len({p.player for p in left}) != TEAM_SIZE:
        return {}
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


def vote(players: list[dict[str, Any]]) -> dict[tuple[str, str, str], str]:
    events: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    for p in players:
        events[p["player"], p["event"]].append(p)
    roles: dict[tuple[str, str, str], str] = {}
    for (player, event), games in events.items():
        votes: Counter[str] = Counter()
        last: dict[str, Any] = {}
        games.sort(key=lambda player_game: player_game["started_at"])
        for started_at, same_time in groupby(
            games, key=lambda player_game: player_game["started_at"]
        ):
            batch = list(same_time)
            for p in batch:
                current = votes.copy()
                recent = last.copy()
                if p["game_role"] is not None:
                    current[p["game_role"]] += 1
                    recent[p["game_role"]] = started_at
                if current:
                    role = max(reversed(current), key=lambda r: (current[r], recent[r]))
                    roles[player, event, p["game"]] = role
            for p in batch:
                if p["game_role"] is not None:
                    votes[p["game_role"]] += 1
                    last[p["game_role"]] = started_at
    return roles
