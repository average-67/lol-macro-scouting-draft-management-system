from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import THIN
from lol_draft.core.windows import ALL
from lol_draft.evaluate.base.study import Study
from lol_draft.evaluate.players.traits import repeat_tests
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.champions.builds import LEVELS, build_rows
from lol_draft.services.champions.items import FIRST_ITEM_BY

if TYPE_CHECKING:
    from lol_draft.dao.store import Store
    from lol_draft.services.champions.builds import Row

KEYS = (
    CheckKey.first_item_clock,
    CheckKey.first_item_by_12,
    *(CheckKey(f"level_{n}") for n in LEVELS),
    CheckKey.ultimates_per_game,
)


def ultimates_over_champion(rows: list[Row]) -> dict[tuple[int, str], float]:
    total: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    own: dict[tuple[int, str], list[int]] = defaultdict(lambda: [0, 0])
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


def _measures(rows: list[Row]) -> dict[tuple[int, str], dict[str, float]]:
    over = ultimates_over_champion(rows)
    out: dict[tuple[int, str], dict[str, float]] = {}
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


class Builds(Study[list[TestNote]]):
    name = "builds"

    def run(self, store: Store) -> list[TestNote]:
        rows = list(build_rows(store, ALL).values())
        return repeat_tests(rows, _measures(rows), {k: k for k in KEYS})
