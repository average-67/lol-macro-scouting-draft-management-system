from collections import defaultdict
from itertools import groupby
from operator import attrgetter
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.matches.replay import ReplayGame, ReplayOut, ReplayStep

if TYPE_CHECKING:
    from collections.abc import Iterable

    from lol_draft.schemas.checks.evaluation import ReplayRecord

FIRST_STEP = 1


class Replays:
    def __init__(self, records: Iterable[ReplayRecord], keys: dict[int, str]) -> None:
        self._by_key: dict[str, list[ReplayRecord]] = defaultdict(list)
        for r in records:
            if r.series in keys:
                self._by_key[keys[r.series]].append(r)

    @property
    def keys(self) -> frozenset[str]:
        return frozenset(self._by_key)

    def find(self, team: str, key: str) -> ReplayOut | None:
        records = self._by_key.get(key, [])
        teams = {r.team for r in records}
        if team not in teams:
            return None
        mine = sorted((r for r in records if r.team == team), key=lambda r: (r.number, r.seq))
        opponent = next(t for t in teams if t != team)
        return _replay(key, opponent, mine)


def _replay(key: str, opponent: str, records: list[ReplayRecord]) -> ReplayOut:
    hits = scored = 0
    games = []
    for number, taken in groupby(records, key=attrgetter("number")):
        steps = list(taken)
        shown = []
        for r in steps:
            scored += r.hit is not None
            hits += bool(r.hit)
            shown.append(
                ReplayStep(
                    step=r.seq,
                    kind=r.kind,
                    shown=r.shown,
                    played=[r.champion] if r.champion else [],
                    hit=r.hit,
                    place=r.place,
                    miss=r.miss,
                    running=Share(count=hits, total=scored),
                )
            )
        games.append(
            ReplayGame(game_number=number, first_pick=steps[0].seq == FIRST_STEP, steps=shown)
        )
    return ReplayOut(
        key=key,
        date=key[:10],
        opponent=opponent,
        hit=Share(count=hits, total=scored),
        games=games,
    )
