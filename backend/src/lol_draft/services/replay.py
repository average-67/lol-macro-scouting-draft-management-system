from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Rate
from lol_draft.core.rules import DRAFT_LISTS
from lol_draft.schemas.enums import CheckKey, Unit
from lol_draft.schemas.replay import ReplayEntry, ReplayGame, ReplayIndexOut, ReplayOut, ReplayStep

if TYPE_CHECKING:
    from lol_draft.schemas.evaluation import ReplayRecord

FIRST_STEP = 1  # the team that takes step 1 has first selection


class Replays:
    """The replays of every team and series, from the steps `lol-draft evaluate` walked."""

    def __init__(
        self, records: list[ReplayRecord], slugs: dict[str, str], keys: dict[str, str]
    ) -> None:
        self.slugs, self.keys = slugs, keys
        self.by_series: dict[str, list[ReplayRecord]] = defaultdict(list)
        for r in records:
            if r.series in keys:
                self.by_series[r.series].append(r)

    # the series keys that have a replay
    def replayed(self) -> frozenset[str]:
        return frozenset(self.keys[s] for s in self.by_series)

    # team id -> series key -> that team's replay of the series
    def build(self) -> dict[str, dict[str, ReplayOut]]:
        out: dict[str, dict[str, ReplayOut]] = defaultdict(dict)
        for series, records in self.by_series.items():
            teams = list(dict.fromkeys(r.team for r in records))
            for team in teams:
                other = next((t for t in teams if t != team), None)
                if other in self.slugs and team in self.slugs:
                    out[team][self.keys[series]] = self._series(series, team, other, records)
        return out

    def _series(self, series: str, team: str, other: str, records: list[ReplayRecord]) -> ReplayOut:
        mine = sorted((r for r in records if r.team == team), key=lambda r: (r.number, r.seq))
        by_game: dict[int, list[ReplayRecord]] = defaultdict(list)
        for r in mine:
            by_game[r.number].append(r)
        hits = scored = 0
        games = []
        for number, steps in by_game.items():
            out = []
            for r in steps:
                scored += r.hit is not None
                hits += bool(r.hit)
                out.append(
                    ReplayStep(
                        step=r.seq,
                        kind=r.kind,
                        champion=r.champion,
                        shown=r.shown,
                        hit=r.hit,
                        running=Rate(x=hits, n=scored, unit=Unit.steps),
                    )
                )
            games.append(
                ReplayGame(
                    number=number,
                    first_pick=steps[0].seq == FIRST_STEP,
                    steps=out,
                )
            )
        key = self.keys[series]
        return ReplayOut(
            evidence=DRAFT_LISTS[CheckKey.draft_lists],
            test=CheckKey.draft_lists,
            key=key,
            date=key[:10],
            opponent=self.slugs[other],
            hit=Rate(x=hits, n=scored, unit=Unit.steps),
            games=games,
        )


def index(replays: dict[str, ReplayOut]) -> ReplayIndexOut:
    found = sorted(replays.values(), key=lambda r: (r.date, r.key), reverse=True)
    return ReplayIndexOut(
        evidence=DRAFT_LISTS[CheckKey.draft_lists],
        test=CheckKey.draft_lists,
        matches=[
            ReplayEntry(key=r.key, date=r.date, opponent=r.opponent, hit=r.hit) for r in found
        ],
    )
