# A coach knows the starting five before the draft. Settings were chosen on 2025 H2, except the
# list length and the presence weight, chosen on 2026 games (services/draft/scoring.py).

from bisect import bisect_left
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import UTC, datetime
from itertools import groupby
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft import ORDER, ROLES, Step, decayed_pool
from lol_draft.core.evidence import Evidence, Share
from lol_draft.core.stats import cluster_bootstrap, cluster_gain, lift, x_of_n
from lol_draft.core.windows import patch_version
from lol_draft.dao.build_reads import seen
from lol_draft.dao.counters import CounterDao
from lol_draft.schemas.enums import CheckKey, EvalKind, Scope, TestStatistic
from lol_draft.schemas.evaluation import EvalRow, Evaluation, ReplayRecord, StepHit, TestNote
from lol_draft.services.draft.counter_rows import LaneBook, counter_rows
from lol_draft.services.draft.counts import Counts, DraftCounts, games_in_order
from lol_draft.services.draft.lanes import EDGE_GOLD, lane_edges
from lol_draft.services.draft.next_game import INSTEAD, SHORTLIST, next_game, open_picks
from lol_draft.services.draft.scoring import SHOWN, Drafter, sureness
from lol_draft.services.draft.situation import Seat, Situation

if TYPE_CHECKING:
    from sqlalchemy import Engine

EVALUATION_VERSION = 25  # part of the cache file name in cli.py
CHOSEN_ON = "2025, July to December"
CHOSEN_FROM = datetime(2025, 7, 1, tzinfo=UTC)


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
class _Base:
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


class _Score:
    def __init__(self) -> None:
        self.events: list[tuple[Key, str, bool]] = []
        self.league = _Base()
        self.team = _Base()
        self.meta: dict[str, tuple[str, str | None]] = {}  # game -> series, patch
        self.replay: list[ReplayRecord] = []
        self.ours: dict[Key, list[int]] = defaultdict(lambda: [0, 0])
        self.steps: dict[tuple[int, int], list[int]] = defaultdict(lambda: [0, 0])  # season, seq
        self.lanes: dict[int, dict[str, list[int]]] = defaultdict(
            lambda: defaultdict(lambda: [0, 0])
        )

    def lane(self, season: int, series: str, *, led: bool) -> None:
        cell = self.lanes[season][series]
        cell[0] += led
        cell[1] += 1

    # the flagged champion led its lane at 15:00 (a coin: 0.5), by season; the latest season's
    # series-cluster interval gives the evidence
    def lane_test(self) -> list[TestNote]:
        if not self.lanes:
            return []
        season = max(self.lanes)
        cells = self.lanes[season]
        led = Share(
            count=sum(c[0] for c in cells.values()), total=sum(c[1] for c in cells.values())
        )
        span = cluster_bootstrap([(x, n) for x, n in cells.values()])
        evidence = Evidence.untested if span is None else _evidence((span[0] - 0.5, span[1] - 0.5))
        return [
            TestNote(
                key=CheckKey.lane_flag,
                evidence=evidence,
                statistic=TestStatistic.share,
                value=round(led.count / led.total, 4) if led.total else None,
                low=None if span is None else round(span[0], 4),
                high=None if span is None else round(span[1], 4),
                baseline=0.5,
                hit=led,
                season=season,
            )
        ]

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

    def record(
        self, played: Played, step: Step, team: str, actual: str | None, shown: list[str] | None
    ) -> None:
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
                shown=shown or [],
                hit=None if shown is None else actual in shown,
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
    def _gains(self, base: _Base) -> dict[Key, tuple[float, float] | None]:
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
                    evidence=_evidence(span),
                    team=team,
                    team_gain=lift(hit, team) if team else None,
                    team_gain_low=round(team_span[0], 4) if team_span else None,
                    team_gain_high=round(team_span[1], 4) if team_span else None,
                )
            )
        return out


def _evidence(span: tuple[float, float] | None) -> Evidence:
    if span is None:
        return Evidence.untested
    return Evidence.repeats if span[0] > 0 else Evidence.history


# the lists of one step: ours, the league's most picked or banned, the team's own last 15 games
@dataclass(frozen=True)
class Lists:
    ours: list[str]
    league: list[str]
    team: list[str]


# The full orders below are kept for the counts they were made from: a day's counts serve every
# step of its games (they are rebuilt once a day), so each order is sorted once, not per step.
_ORDERS: list[Any] = [None, {}]


def _orders(counts: DraftCounts) -> dict[tuple, list[str]]:
    if _ORDERS[0] is not counts:
        _ORDERS[:] = [counts, {}]
    return _ORDERS[1]


# the team's picks in the role (bans in the phase when no role) over its last 15 games, ties by the
# league's count
def _team_list(
    counts: DraftCounts, team: str, phase: int, role: str | None, gone: set[str]
) -> list[str]:
    orders = _orders(counts)
    if (key := ("team", team, phase, role)) not in orders:
        if role:
            own: Counter[str] = Counter()
            for ph in (1, 2):
                found, _ = counts.team_picks_in(team, ph)
                own.update({c: k for (c, r), k in found.items() if r == role})
            league = counts.role_meta().get(role, Counter())
        else:
            own, _ = counts.team_bans_in(team, phase)
            league = counts.league_bans(phase)
        orders[key] = sorted({*own, *league}, key=lambda c: (-own[c], -league[c], c))
    return [c for c in orders[key] if c not in gone][:SHOWN]


def _league_list(
    counts: DraftCounts, kind: str, phase: int, role: str | None, gone: set[str]
) -> list[str]:
    orders = _orders(counts)
    if (key := ("league", kind, phase, role)) not in orders:
        if kind == "pick":
            c = (
                counts.role_meta().get(role or "", Counter())
                if role
                else sum(counts.role_meta().values(), Counter())
            )
        else:
            c = counts.league_bans(phase)
        orders[key] = [x for x, _ in c.most_common()]
    return [x for x in orders[key] if x not in gone][:SHOWN]


def evaluate(
    build: Engine, start: datetime = CHOSEN_FROM, report: Report | None = None
) -> Evaluation:
    with build.connect() as conn:
        t = seen(conn)
    counts = Counts()
    handles = {p["player"]: p["name"] for p in t.players}
    game_of = {g["game"]: g for g in t.games}
    locks: dict[str, set[str]] = defaultdict(set)
    bans: dict[tuple[str, str], set[str]] = defaultdict(set)
    last: dict[str, tuple[str, dict[str, str]]] = {}  # team -> series, role -> player of its game
    lanes = _lane_gold(t.players)
    lane_cuts = _LaneCuts(t.players)
    score = _Score()
    ordered = games_in_order(t)
    # day walk-forward: a game is scored on the games of the days before it, so the meta and team
    # tables are rebuilt once a day, not once a game (16k games made per-game rebuilds take hours)
    for day, tied in groupby(ordered, key=lambda pair: _day(game_of[pair[0][0]["game"]])):
        batch = list(tied)
        season = game_of[batch[0][0][0]["game"]]["season"]
        # the lists of this batch read only the teams that play in it
        playing = {a["team"]: a["team"] for draft, _, _ in batch for a in draft}
        drafter = Drafter(CounterDao.from_rows(counter_rows(counts, playing, handles, season)))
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
                    _previous(counts, handles, last, series),
                    {handles.get(p, p): tuple(counts.player.get(p, ())) for p in lineup.values()},
                    lanes.get(game["game"], {}),
                    lane_cuts.before(day),
                    game["game_number"],
                )
                _score_game(drafter, played, score)
            seats_now: dict[str, dict[str, str]] = {}
            for a in draft:
                if a["champion"] and a["kind"] == "pick":
                    locks[series].add(a["champion"])
                    if a["role"] and (p := lineup.get((a["team"], a["champion"]))):
                        seats_now.setdefault(a["team"], {})[a["role"]] = p
                elif a["champion"]:
                    bans[(series, a["team"])].add(a["champion"])
            last |= {team: (series, seats) for team, seats in seats_now.items()}
        for draft, lineup, played in batch:
            counts.add(draft, lineup, played)
    if report is not None:
        done = score.report()
        report.spans, report.patches = done.spans, done.patches
    return Evaluation(
        rows=score.rows(), by_step=score.by_step(), tests=score.lane_test(), replay=score.replay
    )


def _day(game: dict) -> datetime:
    return game["started_at"].replace(hour=0, minute=0, second=0, microsecond=0)


def _in_order(draft: list[dict]) -> bool:
    first = draft[0]["team"]
    return len(draft) == len(ORDER) and all(
        (a["team"] == first) == (step.slot == "A") for a, step in zip(draft, ORDER, strict=True)
    )


# a seat of the previous game of the series: the player's name and his champions, oldest first
@dataclass(frozen=True)
class Past:
    handle: str
    history: tuple[str, ...]


@dataclass(frozen=True)
class Played:
    draft: list[dict]
    lineup: dict[tuple[str, str], str]
    locked: set[str]
    bans: dict[tuple[str, str], set[str]]
    series: str
    season: int
    previous: dict[str, dict[str, Past]] = field(default_factory=dict)  # team -> role -> seat
    history: dict[str, tuple[str, ...]] = field(default_factory=dict)  # player -> champions
    lanes: dict[tuple[str, str], tuple[str, float]] = field(default_factory=dict)
    lane_counts: CounterDao | None = None  # the lane model fitted on the games before this one
    number: int = 0  # place of the game in its series


# the teams' lineups from their last game, when it was in this series
def _previous(
    counts: Counts,
    handles: dict[str, str],
    last: dict[str, tuple[str, dict[str, str]]],
    series: str,
) -> dict[str, dict[str, Past]]:
    return {
        team: {
            role: Past(handles.get(p, p), tuple(counts.player.get(p, ())))
            for role, p in seats.items()
        }
        for team, (of, seats) in last.items()
        if of == series
    }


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


# game 2 on: each pick of a team against the 10 shown for its role from the previous game's
# lineup, and against that player's 10 most-played champions still open
def _score_next_game(drafter: Drafter, played: Played, score: _Score) -> None:
    game = played.draft[0]["game"]
    key = (played.season, EvalKind.next_game_in_list, 0, Scope.all, SHORTLIST)
    for team, seats in played.previous.items():
        if not played.locked:
            return
        shown = {
            p.role: p.champions
            for p in next_game(drafter.c, {r: s.handle for r, s in seats.items()}, played.locked)
        }
        usual = {}
        for role, seat in seats.items():
            plays = Counter(seat.history)
            open_ = [c for c in plays if c not in played.locked]
            usual[role] = sorted(open_, key=lambda c: (-plays[c], c))[:SHORTLIST]
        for a in played.draft:
            if a["team"] == team and a["kind"] == "pick" and a["role"] in shown:
                score.add(
                    key,
                    hit=a["champion"] in shown[a["role"]],
                    game=game,
                    base=a["champion"] in usual[a["role"]],
                )


# each pick by a player with a pool champion already locked, banned or picked at that step,
# against the 3 shown for the player and against the league's 3 most picked open in the role
def _score_instead(
    drafter: Drafter, played: Played, seats: dict[str, dict[str, Seat]], score: _Score
) -> None:
    gone = set(played.locked)
    key = (played.season, EvalKind.instead_in_list, 0, Scope.all, INSTEAD)
    for a in played.draft:
        seat = seats.get(a["team"], {}).get(a["role"] or "")
        pool = decayed_pool(played.history.get(seat.player, ())) if seat else set()
        if seat and a["kind"] == "pick" and a["champion"] and a["role"] and gone & pool:
            shown = open_picks(drafter.c, seat.player, a["role"], gone, INSTEAD)
            meta = drafter.c.role_meta().get(a["role"], Counter())
            league = [c for c, _ in meta.most_common() if c not in gone][:INSTEAD]
            score.add(key, hit=a["champion"] in shown, game=a["game"], base=a["champion"] in league)
        if a["champion"]:
            gone.add(a["champion"])


# each lane whose flag the app would raise (one champion 250+ gold ahead of the other at 15:00 by
# `lane_edges`, from the games before this one): did the flagged champion lead at 15:00
def _lane_gold(players: list[dict]) -> dict[str, dict[tuple[str, str], tuple[str, float]]]:
    out: dict[str, dict[tuple[str, str], tuple[str, float]]] = defaultdict(dict)
    for p in players:
        if p["role"] and p["champion"] and p["gold_15"] is not None:
            out[p["game"]][p["team"], p["role"]] = (p["champion"], p["gold_15"])
    return out


# the lane model of the players before a time; the times only grow, so each player is added once
class _LaneCuts:
    def __init__(self, players: list[dict]) -> None:
        self.players, self.at, self.book = players, 0, LaneBook()
        self.kept: tuple[datetime, CounterDao] | None = None

    def before(self, when: datetime) -> CounterDao:
        if self.kept is None or self.kept[0] != when:
            cut = bisect_left(self.players, when, key=lambda p: p["started_at"])
            if self.kept is not None and cut == self.at:  # no new player: the same model
                self.kept = (when, self.kept[1])
                return self.kept[1]
            self.book.add(self.players[self.at : cut])
            self.at = cut
            self.kept = (when, CounterDao.from_rows(self.book.rows()))
        return self.kept[1]


def _score_lanes(played: Played, teams: list[str], score: _Score) -> None:
    if played.lane_counts is None:
        return
    for role in ROLES:
        seats = [played.lanes[team, role] for team in teams if (team, role) in played.lanes]
        for champion, gold in seats:
            for other, theirs in seats:
                edges = lane_edges(played.lane_counts, role, other) if other != champion else {}
                if (edge := edges.get(champion)) and edge.edge >= EDGE_GOLD and gold != theirs:
                    score.lane(played.season, played.series, led=gold > theirs)


def _score_game(drafter: Drafter, played: Played, score: _Score) -> None:
    draft, lineup, locked, bans = played.draft, played.lineup, played.locked, played.bans
    game = draft[0]["game"]
    series, season = played.series, played.season
    teams = list(dict.fromkeys(a["team"] for a in draft))
    seats = _seats(draft, lineup, teams)
    _score_next_game(drafter, played, score)
    _score_lanes(played, teams, score)
    _score_instead(drafter, played, seats, score)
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
            names = Lists(
                [o.champion for o in drafter.bans(s)],
                _league_list(drafter.c, "ban", step.phase, None, gone),
                _team_list(drafter.c, team, step.phase, None, gone),
            )
            if actual:
                score.add(
                    (season, EvalKind.ban_in_list, step.phase, Scope.all, SHOWN),
                    hit=actual in names.ours,
                    game=game,
                    base=actual in names.league,
                    team=actual in names.team,
                )
                score.step(season, step.seq, hit=actual in names.ours)
            score.record(played, step, team, actual, names.ours if actual else None)
            score.add_ban_names(
                (season, EvalKind.ban_names_gone, step.phase, Scope.all, SHOWN), names, later, game
            )
        else:
            role = a["role"]
            lists, shares = drafter.pick_lists(s)
            score.record(
                played,
                step,
                team,
                actual,
                [o.champion for o in lists[role]] if role in lists else None,
            )
            if role in lists:
                mine = [o.champion for o in lists[role]]
                base = _league_list(drafter.c, "pick", step.phase, role, gone)
                own = _team_list(drafter.c, team, step.phase, role, gone)
                score.add(
                    (season, EvalKind.pick_in_list, step.phase, Scope.all, SHOWN),
                    hit=actual in mine,
                    game=game,
                    base=actual in base,
                    team=actual in own,
                )
                score.step(season, step.seq, hit=actual in mine)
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
                    team=actual in own[:1],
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
    span = report.spans.get((r.season, r.kind, r.phase or 0, r.lists, r.shown))
    return f" ({span[0]:.0%}-{span[1]:.0%})" if span else ""


HEADER = (
    "# Evaluation\n\n"
    "Generated by `uv run lol-draft evaluate`; do not edit by hand. Held-out tests of what the "
    "API serves: the draft lists, the macro claims, each served call and the inferred roles.\n\n"
)


def to_markdown(rows: list[EvalRow], report: Report | None = None) -> str:
    report = report or Report()
    lines = [
        "## Draft lists: how often they held what teams did",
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
        (
            "next_game_in_list scores the Fearless shortlist of the ledger: from game 2 of a "
            "series, each pick against the 10 shown for its role from the previous game's "
            "lineup; its second column is that player's 10 most-played champions still open."
        ),
        "",
        (
            "instead_in_list scores the ledger's 3 `instead` picks: each pick by a player with a "
            "pool champion already locked, banned or picked at that step; its second column is "
            "the league's 3 most picked open champions in the role."
        ),
        "",
        "| Season | Test | Phase | Lists | Shown | Ours | League list | Team's last 15 games |",
        "| -- | -- | -- | -- | -- | -- | -- | -- |",
    ]
    for r in rows:
        base = x_of_n(r.league) if r.league else "-"
        team = x_of_n(r.team) if r.team else "-"
        lines.append(
            f"| {r.season} | {r.kind} | {r.phase or '-'} | {r.lists} | {r.shown} | "
            f"{x_of_n(r.hit)}{_span(r, report)} | {base} | {team} |"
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
        "### Hits per patch",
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


# fixed decimals, never 5.9e-05: a coach-facing table is read by eye
def _plain(value: float) -> str:
    return f"{value + 0.0:.6f}".rstrip("0").rstrip(".")


# the tests with their own key: evidence, the numbers they measured and their counts
def served_markdown(tests: list[TestNote]) -> str:
    lines = [
        "## Served tests",
        "",
        "Recomputed on every run from the rule the API serves; the counts are `x/n`.",
        "",
        "| Test | Evidence | Numbers | Counts |",
        "| -- | -- | -- | -- |",
    ]
    for t in tests:
        low_high = (
            "" if t.low is None or t.high is None else f" [{_plain(t.low)}, {_plain(t.high)}]"
        )
        numbers = f"{t.statistic} {_plain(t.value)}{low_high}" if t.value is not None else "-"
        found = [f"{name} {x_of_n(r)}" for name, r in (("hit", t.hit), ("league", t.league)) if r]
        found += [
            f"{name} {v}"
            for name, v in (
                ("games", t.games),
                ("clusters", t.clusters),
                ("pairs", t.pairs),
                ("teams", t.teams),
                ("players", t.players),
            )
            if v
        ]
        counts = ", ".join(found) or "-"
        lines.append(f"| {t.key} | {t.evidence} | {numbers} | {counts} |")
    return "\n".join(lines) + "\n"
