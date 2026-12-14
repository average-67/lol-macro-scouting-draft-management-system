# The privacy floor of the app database (docs/decisions.md, section 2): the export writer drops what
# falls under it and the leak scan fails on what is left. Both read these values and nothing else.

from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from collections.abc import Callable

MIN_GAMES = 2  # a group, rate, mean or curve point over one game is that game
MIN_CELL = 8  # a map cell with fewer spots can point at one game
GRID = 20  # stored map cells per side: 5 x 5 of the build's 100 grid
FORBIDDEN_COLUMNS = frozenset(
    {"game_id", "series_id", "date", "started_at", "player_id", "team_id"}
)


def keep_group(games: int) -> bool:
    return games >= MIN_GAMES


def keep_cell(n: int) -> bool:
    return n >= MIN_CELL


# the parts of a total that stay published: the smallest goes when the total minus all the parts
# would be one game (subtraction gives that game); `order` breaks a tie between equal sizes
def without_remainder[K](
    sizes: dict[K, int], whole: int, order: Callable[[K], Any] = lambda k: k
) -> dict[K, int]:
    kept = dict(sizes)
    if one_game(whole - sum(kept.values())) and kept:
        del kept[min(kept, key=lambda k: (kept[k], order(k)))]
    return kept


# a count over one game: under the floor, yet not empty; any published Rate with this n is hidden
def one_game(n: int) -> bool:
    return n > 0 and not keep_group(n)


RATE_KEYS = frozenset({"x", "n", "unit"})


# the shape of a published Rate, read from a dict
def is_rate(d: dict) -> bool:
    return d.keys() >= RATE_KEYS
