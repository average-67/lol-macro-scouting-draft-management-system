# A coach knows the starting five before the draft. Settings were chosen on 2025 H2, except the
# list length and the presence weight, chosen on 2026 games (services/draft/scoring.py).

from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import UTC, datetime
from itertools import groupby
from typing import TYPE_CHECKING

from lol_draft.core.draft import ORDER
from lol_draft.core.evidence import Evidence, Rate
from lol_draft.core.stats import cluster_bootstrap, cluster_gain, lift, x_of_n
from lol_draft.core.windows import patch_version
from lol_draft.dao.build_reads import seen
from lol_draft.dao.counters import CounterDao
from lol_draft.schemas.enums import CheckKey, EvalKind, Scope, Unit
from lol_draft.schemas.reference import EvalRow, Evaluation, StepHit
from lol_draft.services.draft.counter_rows import counter_rows
from lol_draft.services.draft.counts import Counts, DraftCounts, games_in_order
from lol_draft.services.draft.scoring import SHOWN, Drafter, sureness
from lol_draft.services.draft.situation import Seat, Situation

if TYPE_CHECKING:
    from sqlalchemy import Engine

EVALUATION_VERSION = 5  # part of the cache file name in cli.py
CHOSEN_ON = "2025, July to December"
CHOSEN_FROM = datetime(2025, 7, 1, tzinfo=UTC)
MIN_PATCH_GAMES = 2  # a patch with one game is one game: never a row (docs/decisions.md, rule 4)


# (season, kind, phase, scope, shown) -> [hits, scored]
type Key = tuple[int, EvalKind, int, Scope, int]


# what the markdown adds to the rows: the series-cluster span of each rate and, per patch, the hits
# of the all-lists rows as (patch, kind, phase, hits, scored)
@dataclass
class Report:
    spans: dict[Key, tuple[float, float]] = field(default_factory=dict)
    patches: list[tuple[str, EvalKind, int, int, int]] = field(default_factory=list)


class _Score:
    def __init__(self) -> None:
        self.events: list[tuple[Key, str, bool]] = []
        self.base_events: list[tuple[Key, str, bool]] = []
        self.meta: dict[str, tuple[str, str | None]] = {}  # game -> series, patch
        self.ours: dict[Key, list[int]] = defaultdict(lambda: [0, 0])
        self.base: dict[Key, list[int]] = defaultdict(lambda: [0, 0])
        self.ours_games: dict[Key, set[str]] = defaultdict(set)
        self.base_games: dict[Key, set[str]] = defaultdict(set)
        self.steps: dict[tuple[int, int], list[int]] = defaultdict(lambda: [0, 0])  # season, seq
        self.step_games: dict[tuple[int, int], set[str]] = defaultdict(set)

    def add(self, key: Key, *, hit: bool, game: str, base: bool | None = None) -> None:
        self.events.append((key, game, hit))
        self.ours[key][0] += hit
        self.ours[key][1] += 1
        self.ours_games[key].add(game)
        if base is not None:
            self.add_base(key, hit=base, game=game)

    def add_base(self, key: Key, *, hit: bool, game: str) -> None:
        self.base_events.append((key, game, hit))
        self.base[key][0] += hit
        self.base[key][1] += 1
        self.base_games[key].add(game)

    def add_ban_names(
        self, key: Key, shown: list[str], base: list[str], later: set[str], game: str
    ) -> None:
        for champion in shown:
            self.add(key, hit=champion in later, game=game)
        for champion in base:
            self.add_base(key, hit=champion in later, game=game)

    def step(self, season: int, seq: int, *, game: str, hit: bool) -> None:
        self.steps[season, seq][0] += hit
        self.steps[season, seq][1] += 1
        self.step_games[season, seq].add(game)

    # the latest season only: the earlier ones include the games the settings were chosen on
    def by_step(self) -> list[StepHit]:
        latest = max((season for season, _ in self.steps), default=0)
        return [
            StepHit(
                step=seq,
                hit=Rate(x=x, n=n, unit=Unit.steps).with_game_samples(
                    len(self.step_games[season, seq])
                ),
            )
            for (season, seq), (x, n) in sorted(self.steps.items())
            if season == latest
        ]

    def report(self) -> Report:
        by_series: dict[Key, dict[str, list[int]]] = defaultdict(
            lambda: defaultdict(lambda: [0, 0])
        )
        by_patch: dict[tuple[str, EvalKind, int], list[int]] = defaultdict(lambda: [0, 0])
        patch_games: dict[str, set[str]] = defaultdict(set)
        for key, game, hit in self.events:
            series, patch = self.meta.get(game, (game, None))
            cell = by_series[key][series]
            cell[0] += hit
            cell[1] += 1
            _, kind, phase, scope, _ = key
            if patch and scope == Scope.all and kind != EvalKind.ban_names_gone:
                patch_games[patch].add(game)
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
            if len(patch_games[patch]) >= MIN_PATCH_GAMES
        ]
        return Report(spans, patches)

    # the gain of each key with its 95% span, resampling the series both lists were scored in
    def _gains(self) -> dict[Key, tuple[float, float] | None]:
        cells: dict[Key, dict[str, list[int]]] = defaultdict(
            lambda: defaultdict(lambda: [0, 0, 0, 0])
        )
        for offset, events in ((0, self.events), (2, self.base_events)):
            for key, game, hit in events:
                cell = cells[key][self.meta.get(game, (game, None))[0]]
                cell[offset] += hit
                cell[offset + 1] += 1
        return {
            key: cluster_gain([(c[0], c[1], c[2], c[3]) for c in by_series.values()])
            for key, by_series in cells.items()
            if key in self.base
        }

    def rows(self) -> list[EvalRow]:
        out = []
        spans = self._gains()
        for key, (x, n) in sorted(self.ours.items()):
            season, kind, phase, scope, shown = key
            unit = Unit.names if kind == EvalKind.ban_names_gone else Unit.steps
            b = self.base.get(key)
            hit = Rate(x=x, n=n, unit=unit).with_game_samples(len(self.ours_games[key]))
            league = (
                Rate(x=b[0], n=b[1], unit=unit).with_game_samples(len(self.base_games[key]))
                if b
                else None
            )
            span = spans.get(key)
            out.append(
                EvalRow(
                    key=CheckKey.draft_lists,
                    kind=kind,
                    season=season,
                    phase=phase,
                    lists=scope,
                    shown=shown,
                    hit=hit,
                    league=league,
                    gain=lift(hit, league) if league else None,
                    gain_low=round(span[0], 4) if span else None,
                    gain_high=round(span[1], 4) if span else None,
                    evidence=_evidence(span),
                )
            )
        return out


def _evidence(span: tuple[float, float] | None) -> Evidence:
    if span is None:
        return Evidence.untested
    return Evidence.repeats if span[0] > 0 else Evidence.history


def _league_list(
    counts: DraftCounts, kind: str, phase: int, role: str | None, gone: set[str]
) -> list[str]:
    if kind == "pick":
        c = (
            counts.role_meta().get(role or "", Counter())
            if role
            else sum(counts.role_meta().values(), Counter())
        )
    else:
        c = counts.league_bans(phase)
    return [x for x, _ in c.most_common() if x not in gone][:SHOWN]


def evaluate(
    build: Engine, start: datetime = CHOSEN_FROM, report: Report | None = None
) -> Evaluation:
    with build.connect() as conn:
        t = seen(conn)
    counts = Counts()
    teams = {a["team"]: a["team"] for a in t.draft}
    handles = {p["player"]: p["name"] for p in t.players}
    game_of = {g["game"]: g for g in t.games}
    locks: dict[str, set[str]] = defaultdict(set)
    bans: dict[tuple[str, str], set[str]] = defaultdict(set)
    score = _Score()
    ordered = games_in_order(t)
    for _, tied in groupby(ordered, key=lambda pair: game_of[pair[0][0]["game"]]["started_at"]):
        batch = list(tied)
        season = game_of[batch[0][0][0]["game"]]["season"]
        drafter = Drafter(CounterDao.from_rows(counter_rows(counts, teams, handles, season)))
        for draft, lineup, _ in batch:
            game = game_of[draft[0]["game"]]
            series = game["series"]
            score.meta[game["game"]] = (series, game["patch"])
            if game["season"] is not None and game["started_at"] >= start and _in_order(draft):
                played = Played(
                    draft,
                    {key: handles.get(player, player) for key, player in lineup.items()},
                    locks[series],
                    bans,
                    series,
                    game["season"],
                )
                _score_game(drafter, played, score)
            for a in draft:
                if a["champion"] and a["kind"] == "pick":
                    locks[series].add(a["champion"])
                elif a["champion"]:
                    bans[(series, a["team"])].add(a["champion"])
        for draft, lineup, played in batch:
            counts.add(draft, lineup, played)
    if report is not None:
        done = score.report()
        report.spans, report.patches = done.spans, done.patches
    return Evaluation(rows=score.rows(), by_step=score.by_step())


def _in_order(draft: list[dict]) -> bool:
    first = draft[0]["team"]
    return len(draft) == len(ORDER) and all(
        (a["team"] == first) == (step.slot == "A") for a, step in zip(draft, ORDER, strict=True)
    )


@dataclass(frozen=True)
class Played:
    draft: list[dict]
    lineup: dict[tuple[str, str], str]
    locked: set[str]
    bans: dict[tuple[str, str], set[str]]
    series: str
    season: int


# lineup is (team, champion) -> player; the drafter wants team -> role -> player
def _seats(
    draft: list[dict], lineup: dict[tuple[str, str], str], teams: list[str]
) -> dict[str, dict[str, Seat]]:
    seats: dict[str, dict[str, Seat]] = {team: {} for team in teams}
    for a in draft:
        p = lineup.get((a["team"], a["champion"]))
        if a["kind"] == "pick" and a["role"] and p:
            seats[a["team"]][a["role"]] = Seat(p, p)
    return seats


def _score_game(drafter: Drafter, played: Played, score: _Score) -> None:
    draft, lineup, locked, bans = played.draft, played.lineup, played.locked, played.bans
    game = draft[0]["game"]
    series, season = played.series, played.season
    teams = list(dict.fromkeys(a["team"] for a in draft))
    seats = _seats(draft, lineup, teams)
    gone = set(locked)
    picked: dict[str, list[tuple[str, str | None]]] = {team: [] for team in teams}
    for i, (a, step) in enumerate(zip(draft, ORDER, strict=True)):
        team = a["team"]
        opponent = next(x for x in teams if x != team)
        s = Situation(
            team=team,
            opponent=opponent,
            kind=step.kind,
            phase=step.phase,
            seq=step.seq,
            gone=frozenset(gone),
            picked={k: list(v) for k, v in picked.items()},
            lineups=seats,
            series_bans={k: frozenset(bans[(series, k)]) for k in teams},
        )
        actual = a["champion"]
        later = {x["champion"] for x in draft[i:] if x["champion"]}
        if step.kind == "ban":
            shown = [o.champion for o in drafter.bans(s)]
            base = _league_list(drafter.c, "ban", step.phase, None, gone)
            if actual:
                score.add(
                    (season, EvalKind.ban_in_list, step.phase, Scope.all, SHOWN),
                    hit=actual in shown,
                    game=game,
                    base=actual in base,
                )
                score.step(season, step.seq, game=game, hit=actual in shown)
            score.add_ban_names(
                (season, EvalKind.ban_names_gone, step.phase, Scope.all, SHOWN),
                shown,
                base,
                later,
                game,
            )
        else:
            role = a["role"]
            lists, shares = drafter.pick_lists(s)
            if role in lists:
                mine = [o.champion for o in lists[role]]
                base = _league_list(drafter.c, "pick", step.phase, role, gone)
                score.add(
                    (season, EvalKind.pick_in_list, step.phase, Scope.all, SHOWN),
                    hit=actual in mine,
                    game=game,
                    base=actual in base,
                )
                score.step(season, step.seq, game=game, hit=actual in mine)
                if band := sureness(shares[role]):
                    score.add(
                        (season, EvalKind.pick_in_list, step.phase, Scope(band), SHOWN),
                        hit=actual in mine,
                        game=game,
                    )
                score.add(
                    (season, EvalKind.pick_first, step.phase, Scope.all, 1),
                    hit=actual in mine[:1],
                    game=game,
                    base=actual in base[:1],
                )
            order = drafter.role_order(s, list(lists))
            if order and role:
                # in a same-team double pick the order is arbitrary: either role of the pair hits
                roles = {role}
                if (
                    draft[i - 1]["team"] != team
                    and i + 1 < len(draft)
                    and ORDER[i + 1].kind == "pick"
                    and ORDER[i + 1].slot == step.slot
                ):
                    roles.add(draft[i + 1]["role"])
                score.add(
                    (season, EvalKind.role_first, step.phase, Scope.all, 1),
                    hit=order[0] in roles,
                    game=game,
                )
            picked[team].append((actual, role))
        if actual:
            gone.add(actual)


def _span(r: EvalRow, report: Report) -> str:
    span = report.spans.get((r.season, r.kind, r.phase, r.lists, r.shown))
    return f" ({span[0]:.0%}-{span[1]:.0%})" if span else ""


def to_markdown(rows: list[EvalRow], report: Report | None = None) -> str:
    report = report or Report()
    lines = [
        "# Draft lists: how often they held what teams did",
        "",
        (
            f"Settings chosen on {CHOSEN_ON}, except two chosen on 2026 games: the list length (5 "
            "names) and the weight of how often a champion is picked or banned. The 2026 rows are "
            "therefore not fully held out for those two settings."
        ),
        "",
        (
            "The span after each count is a 95% range from resampling whole series 2000 times "
            "(seed 0), because games of one series are not independent."
        ),
        "",
        "| Season | Test | Phase | Lists | Shown | Ours | League list |",
        "| -- | -- | -- | -- | -- | -- | -- |",
    ]
    for r in rows:
        base = x_of_n(r.league) if r.league else "-"
        lines.append(
            f"| {r.season} | {r.kind} | {r.phase} | {r.lists} | {r.shown} | "
            f"{x_of_n(r.hit)}{_span(r, report)} | {base} |"
        )
    if report.patches:
        lines += _patch_table(report)
    return "\n".join(lines) + "\n"


# Counts are walk-forward (each game sees only earlier games) and the settings are fixed, so every
# patch is scored out of sample; the settings are not re-chosen patch by patch.
def _patch_table(report: Report) -> list[str]:
    tests = sorted({(kind, phase) for _, kind, phase, _, _ in report.patches})
    cells = {(p, kind, phase): (x, n) for p, kind, phase, x, n in report.patches}
    patches = list(dict.fromkeys(p for p, *_ in report.patches))
    lines = [
        "",
        "## Hits per patch",
        "",
        (
            "All-lists rows, steps hit out of steps scored, patch by patch (oldest first), and the "
            "pooled result of all patches."
        ),
        "",
        "| Patch | " + " | ".join(f"{kind} {phase}" for kind, phase in tests) + " |",
        "| -- |" + " -- |" * len(tests),
    ]
    pooled = {t: [0, 0] for t in tests}
    for patch in patches:
        row = []
        for t in tests:
            x, n = cells.get((patch, *t), (0, 0))
            pooled[t][0] += x
            pooled[t][1] += n
            row.append(f"{x}/{n}" if n else "-")
        lines.append(f"| {patch} | " + " | ".join(row) + " |")
    lines.append("| All | " + " | ".join(f"{x}/{n}" for x, n in pooled.values()) + " |")
    return lines
