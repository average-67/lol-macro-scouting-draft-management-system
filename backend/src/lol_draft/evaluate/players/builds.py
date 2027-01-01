from collections import defaultdict
from itertools import groupby
from operator import itemgetter
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import THIN
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.champions.builds import LEVELS
from lol_draft.services.champions.items import FIRST_ITEM_BY

if TYPE_CHECKING:
    from lol_draft.services.champions.builds import Row

KEYS = (
    CheckKey.first_item_clock,
    CheckKey.first_item_by_12,
    *(CheckKey(f"level_{n}") for n in LEVELS),
    CheckKey.ultimates_per_game,
)


def ultimates_over_champion(rows: list[Row]) -> dict[tuple[int, str], float]:
    total: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    own: dict[tuple[str, str], list[int]] = defaultdict(lambda: [0, 0])
    counted = sorted(
        (r for r in rows if r["ultimates"] is not None), key=itemgetter("started_at", "game")
    )
    out = {}
    for _, group in groupby(counted, key=itemgetter("started_at")):
        together = list(group)
        for r in together:
            (used, games), (mine, played) = total[r["champion"]], own[r["champion"], r["player"]]
            if games - played >= THIN:
                out[r["game"], r["player"]] = r["ultimates"] - (used - mine) / (games - played)
        for r in together:
            for cell in (total[r["champion"]], own[r["champion"], r["player"]]):
                cell[0] += r["ultimates"]
                cell[1] += 1
    return out


def build_measures(rows: list[Row]) -> dict[tuple[int, str], dict[str, float]]:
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
