# The hits of the draft lists: ours, the league's and the team's own, by season, kind and phase.

from collections import defaultdict
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Share
from lol_draft.core.samples import lift
from lol_draft.core.windows import patch_version
from lol_draft.evaluate.bootstrap import cluster_bootstrap, cluster_gain
from lol_draft.evaluate.lane_flag import LaneHits
from lol_draft.evaluate.notes import evidence_of
from lol_draft.schemas.enums import CheckKey, EvalKind, MissReason, Scope
from lol_draft.schemas.evaluation import EvalRow, ReplayRecord, StepHit

if TYPE_CHECKING:
    from lol_draft.core.draft import Step
    from lol_draft.evaluate.played import Played

# the kinds with a test key of their own, scored in picks and not by phase
CHECKS = {
    EvalKind.next_game_in_list: CheckKey.next_game,
    EvalKind.instead_in_list: CheckKey.instead,
}

# (season, kind, phase, scope, shown) -> [hits, scored]
type Key = tuple[int, EvalKind, int, Scope, int]


# what the markdown adds to the rows: the series-cluster span of each rate and, per patch, the hits
# of the all-lists rows as (patch, kind, phase, hits, scored)
@dataclass
class Report:
    spans: dict[Key, tuple[float, float]] = field(default_factory=dict)
    patches: list[tuple[str, EvalKind, int, int, int]] = field(default_factory=list)


# one baseline list's hits, in the shape of ours
class Baseline:
    def __init__(self) -> None:
        self.events: list[tuple[Key, str, bool]] = []
        self.hits: dict[Key, list[int]] = defaultdict(lambda: [0, 0])

    def add(self, key: Key, *, hit: bool, game: str) -> None:
        self.events.append((key, game, hit))
        self.hits[key][0] += hit
        self.hits[key][1] += 1

    def rate(self, key: Key) -> Share | None:
        found = self.hits.get(key)
        if not found:
            return None
        return Share(count=found[0], total=found[1])


# the lists of one step: ours, the league's most picked or banned, the team's own last 15 games
@dataclass(frozen=True)
class Lists:
    ours: list[str]
    league: list[str]
    team: list[str]


# our five at a step (None: not scored), where the champion taken stood on our whole list, and why
# it was not in the five
@dataclass(frozen=True, slots=True)
class Ours:
    shown: list[str] | None = None
    place: int | None = None
    miss: MissReason | None = None


class Score:
    def __init__(self) -> None:
        self.events: list[tuple[Key, str, bool]] = []
        self.league = Baseline()
        self.team = Baseline()
        self.meta: dict[str, tuple[str, str | None]] = {}  # game -> series, patch
        self.replay: list[ReplayRecord] = []
        self.ours: dict[Key, list[int]] = defaultdict(lambda: [0, 0])
        self.steps: dict[tuple[int, int], list[int]] = defaultdict(lambda: [0, 0])  # season, seq
        self.lanes = LaneHits()

    def add(
        self, key: Key, *, hit: bool, game: str, base: bool | None = None, team: bool | None = None
    ) -> None:
        self.events.append((key, game, hit))
        self.ours[key][0] += hit
        self.ours[key][1] += 1
        if base is not None:
            self.league.add(key, hit=base, game=game)
        if team is not None:
            self.team.add(key, hit=team, game=game)

    def add_ban_names(self, key: Key, lists: Lists, later: set[str], game: str) -> None:
        for champion in lists.ours:
            self.add(key, hit=champion in later, game=game)
        for champion in lists.league:
            self.league.add(key, hit=champion in later, game=game)
        for champion in lists.team:
            self.team.add(key, hit=champion in later, game=game)

    def record(self, played: Played, step: Step, team: str, actual: str | None, ours: Ours) -> None:
        self.replay.append(
            ReplayRecord(
                series=played.series,
                number=played.number,
                team=team,
                season=played.season,
                seq=step.seq,
                kind=step.kind,
                phase=step.phase,
                champion=actual,
                shown=ours.shown or [],
                hit=None if ours.shown is None else actual in ours.shown,
                place=ours.place,
                miss=ours.miss,
            )
        )

    def step(self, season: int, seq: int, *, hit: bool) -> None:
        self.steps[season, seq][0] += hit
        self.steps[season, seq][1] += 1

    # the latest season only: the earlier ones include the games the settings were chosen on
    def by_step(self) -> list[StepHit]:
        latest = max((season for season, _ in self.steps), default=0)
        return [
            StepHit(
                step=seq,
                hit=Share(count=x, total=n),
            )
            for (season, seq), (x, n) in sorted(self.steps.items())
            if season == latest
        ]

    def report(self) -> Report:
        by_series: dict[Key, dict[str, list[int]]] = defaultdict(
            lambda: defaultdict(lambda: [0, 0])
        )
        by_patch: dict[tuple[str, EvalKind, int], list[int]] = defaultdict(lambda: [0, 0])
        for key, game, hit in self.events:
            series, patch = self.meta.get(game, (game, None))
            cell = by_series[key][series]
            cell[0] += hit
            cell[1] += 1
            _, kind, phase, scope, _ = key
            if patch and scope == Scope.all and phase and kind != EvalKind.ban_names_gone:
                by_patch[patch, kind, phase][0] += hit
                by_patch[patch, kind, phase][1] += 1
        spans = {}
        for key, cells in by_series.items():
            if span := cluster_bootstrap([(x, n) for x, n in cells.values()]):
                spans[key] = span
        patches = [
            (patch, kind, phase, x, n)
            for (patch, kind, phase), (x, n) in sorted(
                by_patch.items(), key=lambda i: (patch_version(i[0][0]), i[0][1], i[0][2])
            )
        ]
        return Report(spans, patches)

    # the gain of each key over a baseline with its 95% span, resampling the series both lists
    # were scored in
    def _gains(self, base: Baseline) -> dict[Key, tuple[float, float] | None]:
        cells: dict[Key, dict[str, list[int]]] = defaultdict(
            lambda: defaultdict(lambda: [0, 0, 0, 0])
        )
        for offset, events in ((0, self.events), (2, base.events)):
            for key, game, hit in events:
                cell = cells[key][self.meta.get(game, (game, None))[0]]
                cell[offset] += hit
                cell[offset + 1] += 1
        return {
            key: cluster_gain([(c[0], c[1], c[2], c[3]) for c in by_series.values()])
            for key, by_series in cells.items()
            if key in base.hits
        }

    def rows(self) -> list[EvalRow]:
        out = []
        spans, team_spans = self._gains(self.league), self._gains(self.team)
        for key, (x, n) in sorted(self.ours.items()):
            season, kind, phase, scope, shown = key
            hit = Share(count=x, total=n)
            league, team = self.league.rate(key), self.team.rate(key)
            span, team_span = spans.get(key), team_spans.get(key)
            out.append(
                EvalRow(
                    key=CHECKS.get(kind, CheckKey.draft_lists),
                    kind=kind,
                    season=season,
                    phase=phase or None,
                    lists=scope,
                    shown=shown,
                    hit=hit,
                    league=league,
                    gain=lift(hit, league) if league else None,
                    gain_low=round(span[0], 4) if span else None,
                    gain_high=round(span[1], 4) if span else None,
                    evidence=evidence_of(span),
                    team=team,
                    team_gain=lift(hit, team) if team else None,
                    team_gain_low=round(team_span[0], 4) if team_span else None,
                    team_gain_high=round(team_span[1], 4) if team_span else None,
                )
            )
        return out
