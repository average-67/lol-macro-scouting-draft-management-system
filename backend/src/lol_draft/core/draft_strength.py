import math
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from collections.abc import Iterable, Mapping, Sequence

K_CHAMPION = 67  # pseudo-games at 50% on a champion's win rate


# how far each pick's shrunk win rate (from [wins, games]) is from 50%, summed over the picks:
# mid-draft, the side with more picks gets nothing for that
def draft_strength(champ: Mapping[str, Sequence[int]], drafted: Iterable[str]) -> float:
    total = 0.0
    for c in drafted:
        wins, games = champ.get(c, (0, 0))
        total += (wins + K_CHAMPION / 2) / (games + K_CHAMPION) - 0.5
    return total


# the rating-and-side chance of blue, moved by the gap of the two drafts' strengths (win_draft)
def draft_chance(p_blue: float, weight: float, gap: float) -> float:
    return 1 / (1 + math.exp(-(math.log(p_blue / (1 - p_blue)) + weight * gap)))
