from collections import defaultdict
from statistics import fmean
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import THIN, Share
from lol_draft.core.numbers.traits import SPECS, Row
from lol_draft.dao.reads.seats import detail_player_rows
from lol_draft.dao.store import kept
from lol_draft.schemas.enums import AccuracyKind
from lol_draft.schemas.players import Trait

if TYPE_CHECKING:
    from lol_draft.dao.store import Store
    from lol_draft.schemas.enums import TraitKey

type Slot = tuple[str, str]
PAIR = 2


def lane_opponents(rows: list[Row]) -> dict[tuple[int, str], Row]:
    slots: dict[tuple[int, str], list[Row]] = defaultdict(list)
    for r in rows:
        if r["role"]:
            slots[r["game"], r["role"]].append(r)
    out: dict[tuple[int, str], Row] = {}
    for pair in slots.values():
        if len(pair) == PAIR and pair[0]["team"] != pair[1]["team"]:
            out[pair[0]["game"], pair[0]["player"]] = pair[1]
            out[pair[1]["game"], pair[1]["player"]] = pair[0]
    return out


def measures(rows: list[Row]) -> dict[tuple[int, str], dict[TraitKey, float]]:
    versus = lane_opponents(rows)
    out: dict[tuple[int, str], dict[TraitKey, float]] = {}
    for r in rows:
        opponent = versus.get((r["game"], r["player"]))
        found = {s.key: v for s in SPECS if (v := s.measure(r, opponent)) is not None}
        out[r["game"], r["player"]] = found
    return out


class Table:
    def __init__(self, rows: list[Row]) -> None:
        self.found = measures(rows)
        self.total: dict[Slot, list[float]] = defaultdict(lambda: [0.0, 0])
        self.by_team: dict[tuple[str, str, str], list[float]] = defaultdict(lambda: [0.0, 0])
        teams_of: dict[str, set[str]] = defaultdict(set)
        for r in rows:
            teams_of[r["game"]].add(r["team"])
        mine: dict[tuple[Slot, str], list[float]] = defaultdict(list)
        for r in rows:
            if not r["role"]:
                continue
            for key, v in self.found[r["game"], r["player"]].items():
                slot = (r["role"], key)
                cells = [self.by_team[r["role"], key, t] for t in teams_of[r["game"]]]
                for cell in (self.total[slot], *cells):
                    cell[0] += v
                    cell[1] += 1
                mine[slot, r["player"]].append(v)
        self.means: dict[Slot, list[float]] = defaultdict(list)
        for (slot, _), values in mine.items():
            if len(values) >= THIN:
                self.means[slot].append(fmean(values))

    def league(self, role: str, key: TraitKey, team: str) -> float | None:
        total, own = self.total[role, key], self.by_team[role, key, team]
        return (total[0] - own[0]) / (total[1] - own[1]) if total[1] > own[1] else None

    def rank(self, role: str, key: TraitKey, value: float) -> tuple[int, int]:
        means = self.means[role, key]
        return 1 + sum(m > value for m in means), len(means)


@kept
def table(store: Store, window: str) -> Table:
    return Table(detail_player_rows(store, window))


def of_player(mine: list[Row], role: str, team: str, found: Table, total: int) -> list[Trait]:
    out = []
    for spec in SPECS:
        values = [
            v
            for r in mine
            if (v := found.found.get((r["game"], r["player"]), {}).get(spec.key)) is not None
        ]
        league = found.league(role, spec.key, team)
        if not values or league is None:
            continue
        value = fmean(values)
        rank, ranked = found.rank(role, spec.key, value)
        out.append(
            Trait(
                trait=spec.key,
                kind=AccuracyKind(f"trait_{spec.key}"),
                value=round(value, 3),
                league=round(league, 3),
                rank=rank,
                ranked=ranked,
                played=Share(count=len(values), total=total),
            )
        )
    return out
