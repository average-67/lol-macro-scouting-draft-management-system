from collections import defaultdict
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.numbers.samples import lift
from lol_draft.core.windows import patch_version
from lol_draft.evaluate.base.bootstrap import cluster_bootstrap, cluster_gain
from lol_draft.evaluate.base.notes import evidence_of
from lol_draft.evaluate.draft.replies import ReplyHits
from lol_draft.schemas.checks.evaluation import EvalRow, ReplayRecord, StepHit, TestNote
from lol_draft.schemas.enums import CheckKey, EvalKind, MissReason, Scope, TestStatistic

if TYPE_CHECKING:
    from lol_draft.core.draft.pools import Step
    from lol_draft.evaluate.draft.played import Played

LISTED = (
    EvalKind.ban_in_list,
    EvalKind.ban_names_gone,
    EvalKind.pick_in_list,
    EvalKind.pick_first,
    EvalKind.next_game_in_list,
    EvalKind.instead_in_list,
)

type Key = tuple[int, EvalKind, int, Scope, int]


@dataclass
class Report:
    spans: dict[Key, tuple[float, float]] = field(default_factory=dict)
    patches: list[tuple[str, EvalKind, int, int, int]] = field(default_factory=list)


class Baseline:
    def __init__(self) -> None:
        self.events: list[tuple[Key, int, bool]] = []
        self.hits: dict[Key, list[int]] = defaultdict(lambda: [0, 0])

    def add(self, key: Key, *, hit: bool, game: int) -> None:
        self.events.append((key, game, hit))
        self.hits[key][0] += hit
        self.hits[key][1] += 1

    def rate(self, key: Key) -> Share | None:
        found = self.hits.get(key)
        if not found:
            return None
        return Share(count=found[0], total=found[1])


@dataclass(frozen=True)
class Lists:
    ours: list[str]
    league: list[str]
    team: list[str]


@dataclass(frozen=True, slots=True)
class Ours:
    shown: list[str] | None = None
    place: int | None = None
    miss: MissReason | None = None


class Score:
    def __init__(self) -> None:
        self.events: list[tuple[Key, int, bool]] = []
        self.league = Baseline()
        self.team = Baseline()
        self.meta: dict[int, tuple[int, str | None]] = {}
        self.replay: list[ReplayRecord] = []
        self.ours: dict[Key, list[int]] = defaultdict(lambda: [0, 0])
        self.steps: dict[tuple[int, int], list[int]] = defaultdict(lambda: [0, 0])
        self.replies = ReplyHits()

    def add(
        self, key: Key, *, hit: bool, game: int, base: bool | None = None, team: bool | None = None
    ) -> None:
        self.events.append((key, game, hit))
        self.ours[key][0] += hit
        self.ours[key][1] += 1
        if base is not None:
            self.league.add(key, hit=base, game=game)
        if team is not None:
            self.team.add(key, hit=team, game=game)

    def add_ban_names(self, key: Key, lists: Lists, later: set[str], game: int) -> None:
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
        by_series: dict[Key, dict[int, list[int]]] = defaultdict(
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

    def _cells(self, base: Baseline) -> dict[Key, dict[int, list[int]]]:
        cells: dict[Key, dict[int, list[int]]] = defaultdict(
            lambda: defaultdict(lambda: [0, 0, 0, 0])
        )
        for offset, events in ((0, self.events), (2, base.events)):
            for key, game, hit in events:
                cell = cells[key][self.meta.get(game, (game, None))[0]]
                cell[offset] += hit
                cell[offset + 1] += 1
        return cells

    def _gains(self, base: Baseline) -> dict[Key, tuple[float, float] | None]:
        return {
            key: cluster_gain([(c[0], c[1], c[2], c[3]) for c in by_series.values()])
            for key, by_series in self._cells(base).items()
            if key in base.hits
        }

    def notes(self) -> list[TestNote]:
        pooled: dict[EvalKind, dict[int, list[int]]] = defaultdict(
            lambda: defaultdict(lambda: [0, 0, 0, 0])
        )
        for key, by_series in self._cells(self.league).items():
            for series, cell in by_series.items():
                held = pooled[key[1]][series]
                held[:] = [a + b for a, b in zip(held, cell, strict=True)]
        return [_note(CheckKey(kind.value), pooled.get(kind, {})) for kind in LISTED]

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
                    key=CheckKey(kind.value) if kind in LISTED else CheckKey.draft_lists,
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


def _note(key: CheckKey, by_series: dict[int, list[int]]) -> TestNote:
    x, n, y, m = (sum(c[i] for c in by_series.values()) for i in range(4))
    if not n or not m:
        return TestNote(key=key, evidence=Evidence.untested)
    span = cluster_gain([(c[0], c[1], c[2], c[3]) for c in by_series.values()])
    return TestNote(
        key=key,
        evidence=evidence_of(span),
        statistic=TestStatistic.share_gain,
        value=round(x / n - y / m, 4),
        low=None if span is None else round(span[0], 4),
        high=None if span is None else round(span[1], 4),
        hit=Share(count=x, total=n),
        league=Share(count=y, total=m),
        clusters=len(by_series),
    )
