from collections import defaultdict
from functools import cache
from statistics import fmean
from typing import TYPE_CHECKING

from lol_draft.core.evidence import THIN, Share
from lol_draft.core.traits import SPECS, Row
from lol_draft.dao.build_reads.units import detail_player_rows
from lol_draft.dao.run_cache import per_run
from lol_draft.schemas.enums import AccuracyKind
from lol_draft.schemas.players import Trait

if TYPE_CHECKING:
    from sqlalchemy import Connection

    from lol_draft.schemas.enums import TraitKey

type Slot = tuple[str, str]  # role, trait
PAIR = 2  # the two players of one lane in one game


def lane_opponents(rows: list[Row]) -> dict[tuple[str, str], Row]:
    slots: dict[tuple[str, str], list[Row]] = defaultdict(list)
    for r in rows:
        role = r["game_role"] or r["role"]
        if not r["placeholder"] and role:
            slots[r["game"], role].append(r)
    out: dict[tuple[str, str], Row] = {}
    for pair in slots.values():
        if len(pair) == PAIR and pair[0]["team"] != pair[1]["team"]:
            out[pair[0]["game"], pair[0]["player"]] = pair[1]
            out[pair[1]["game"], pair[1]["player"]] = pair[0]
    return out


def measures(rows: list[Row]) -> dict[tuple[str, str], dict[TraitKey, float]]:
    versus = lane_opponents(rows)
    out: dict[tuple[str, str], dict[TraitKey, float]] = {}
    for r in rows:
        if r["placeholder"]:
            continue
        opponent = versus.get((r["game"], r["player"]))
        found = {s.key: v for s in SPECS if (v := s.measure(r, opponent)) is not None}
        out[r["game"], r["player"]] = found
    return out


class Table:
    """The window's players by role and trait: league means over games the team missed, ranks."""

    def __init__(self, rows: list[Row]) -> None:
        self.found = measures(rows)
        self.total: dict[Slot, list[float]] = defaultdict(lambda: [0.0, 0])
        self.by_team: dict[tuple[str, str, str], list[float]] = defaultdict(lambda: [0.0, 0])
        # a lead is zero-sum within a lane: the league leaves out every game of the team, its
        # opponents' rows included, or it would read as the team's own lead with the sign flipped
        teams_of: dict[str, set[str]] = defaultdict(set)
        for r in rows:
            if not r["placeholder"]:
                teams_of[r["game"]].add(r["team"])
        mine: dict[tuple[Slot, str], list[float]] = defaultdict(list)
        for r in rows:
            if r["placeholder"] or not r["role"]:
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


@per_run
@cache
def table(conn: Connection, window: str) -> Table:
    return Table(detail_player_rows(conn, window))


# the player's traits over `mine` (his games in scope), against the window's table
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
