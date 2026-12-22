# Do a player's first item, level times and ultimates repeat at their next event? The test of the
# traits (evaluate/traits.py) on the numbers of /items, /champions and the levels.

from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.evidence import THIN
from lol_draft.core.windows import ALL
from lol_draft.evaluate.traits import repeat_tests
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.builds import LEVELS, build_rows
from lol_draft.services.items import FIRST_ITEM_BY

if TYPE_CHECKING:
    from sqlalchemy import Engine

    from lol_draft.schemas.evaluation import TestNote
    from lol_draft.services.builds import Row

KEYS = (
    CheckKey.first_item_clock,
    CheckKey.first_item_by_12,
    *(CheckKey(f"level_{n}") for n in LEVELS),
    CheckKey.ultimates_per_game,
)


# how many more ultimates than the champion's other players use: champions differ, and a player
# who keeps the same champions would repeat their number, not the player's own
def ultimates_over_champion(rows: list[Row]) -> dict[tuple[str, str], float]:
    total: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    own: dict[tuple[str, str], list[int]] = defaultdict(lambda: [0, 0])
    counted = [r for r in rows if r["ultimates"] is not None]
    for r in counted:
        for cell in (total[r["champion"]], own[r["champion"], r["player"]]):
            cell[0] += r["ultimates"]
            cell[1] += 1
    out = {}
    for r in counted:
        (used, games), (mine, played) = total[r["champion"]], own[r["champion"], r["player"]]
        if games - played >= THIN:
            out[r["game"], r["player"]] = r["ultimates"] - (used - mine) / (games - played)
    return out


def _measures(rows: list[Row]) -> dict[tuple[str, str], dict[str, float]]:
    over = ultimates_over_champion(rows)
    out: dict[tuple[str, str], dict[str, float]] = {}
    for r in rows:
        first = r["first_item"]
        found = {
            CheckKey.first_item_clock: first,
            CheckKey.first_item_by_12: float(first is not None and first <= FIRST_ITEM_BY),
            **{f"level_{n}": r[f"level_{n}"] for n in LEVELS},
            CheckKey.ultimates_per_game: over.get((r["game"], r["player"])),
        }
        out[r["game"], r["player"]] = {k: v for k, v in found.items() if v is not None}
    return out


def builds_tests(build: Engine) -> list[TestNote]:
    with build.connect() as conn:
        rows = list(build_rows(conn, ALL).values())
    return repeat_tests(rows, _measures(rows), {k: k for k in KEYS})
