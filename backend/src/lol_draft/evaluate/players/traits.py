from operator import itemgetter
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence
from lol_draft.core.numbers.traits import SPECS
from lol_draft.core.windows import ALL
from lol_draft.dao.reads.seats import detail_player_rows
from lol_draft.evaluate.base.bootstrap import benjamini_hochberg
from lol_draft.evaluate.base.study import Study
from lol_draft.evaluate.habits.walk import Claim, scored, walk
from lol_draft.evaluate.players.builds import KEYS, build_measures
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.champions.builds import build_rows
from lol_draft.services.players.traits import measures

if TYPE_CHECKING:
    from lol_draft.dao.store import Store
    from lol_draft.schemas.checks.evaluation import TestNote

Q = 0.05


def player_values(store: Store) -> tuple[list[dict], dict[tuple[int, str], dict]]:
    rows = [r for r in detail_player_rows(store, ALL) if r["role"]]
    traits = measures(detail_player_rows(store, ALL))
    builds = build_measures(list(build_rows(store, ALL).values()))
    found = {
        (r["game"], r["player"]): {
            **{f"trait_{k}": v for k, v in traits[r["game"], r["player"]].items()},
            **builds.get((r["game"], r["player"]), {}),
            CheckKey.macro_cs15: r["cs_15"],
        }
        for r in rows
    }
    return rows, found


def player_tests(rows: list[dict], found: dict, keys: list[CheckKey]) -> list[TestNote]:
    results = []
    for key in keys:
        claim = Claim(
            lambda r, asked=key: found[r["game"], r["player"]].get(asked),
            entity=itemgetter("player", "role"),
            cell=itemgetter("league", "role"),
            scope=itemgetter("league", "role"),
        )
        results.append(scored(key, walk(rows, claim)))
    passed = benjamini_hochberg([p for _, p in results], Q)
    return [
        note
        if ok or note.evidence != Evidence.repeats
        else note.model_copy(update={"evidence": Evidence.history, "strong_teams": False})
        for (note, _), ok in zip(results, passed, strict=True)
    ]


class Players(Study[list["TestNote"]]):
    name = "players"

    def run(self, store: Store) -> list[TestNote]:
        rows, found = player_values(store)
        keys = [CheckKey.macro_cs15, *(CheckKey(f"trait_{s.key}") for s in SPECS), *KEYS]
        return player_tests(rows, found, keys)
