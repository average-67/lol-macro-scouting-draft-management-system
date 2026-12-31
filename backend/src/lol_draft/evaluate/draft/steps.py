from collections import defaultdict
from datetime import UTC, datetime
from itertools import groupby
from typing import TYPE_CHECKING

from lol_draft.core.draft.pools import ORDER
from lol_draft.core.numbers.tally import Tallies, Tally
from lol_draft.dao.reads.drafts import seen
from lol_draft.evaluate.base.study import Study
from lol_draft.evaluate.draft.lane_flag import LaneCuts, lane_gold
from lol_draft.evaluate.draft.lists import score_game
from lol_draft.evaluate.draft.played import Past, Played
from lol_draft.evaluate.draft.score import Report, Score
from lol_draft.schemas.checks.evaluation import Evaluation
from lol_draft.services.draft.lists.counter_rows import counter_rows
from lol_draft.services.draft.lists.counters import Counters
from lol_draft.services.draft.lists.counts import Counts, games_in_order
from lol_draft.services.draft.lists.scoring import Drafter

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

CHOSEN_FROM = datetime(2025, 7, 1, tzinfo=UTC)


def evaluate(
    store: Store, start: datetime = CHOSEN_FROM, report: Report | None = None
) -> Evaluation:
    t = seen(store)
    counts = Counts()
    handles = {p["player"]: p["name"] for p in t.players}
    ids = {name: player for player, name in handles.items()}
    game_of = {g["game"]: g for g in t.games}
    locks: dict[int, set[str]] = defaultdict(set)
    bans: dict[tuple[int, str], set[str]] = defaultdict(set)
    last: dict[str, tuple[int, dict[str, str]]] = {}
    before: dict[int, tuple[tuple[str, str | None], ...]] = {}
    lanes = lane_gold(t.players)
    lane_cuts = LaneCuts(t.players)
    score = Score()
    ordered = games_in_order(t)
    for day, tied in groupby(ordered, key=lambda pair: _day(game_of[pair[0][0]["game"]])):
        batch = list(tied)
        season = game_of[batch[0][0][0]["game"]]["season"]
        playing = {a["team"]: a["team"] for draft, *_ in batch for a in draft}
        read = Counters.from_rows(
            counter_rows(counts, playing, handles, season), Named(counts.faded, ids)
        )
        drafter = Drafter(read)
        for draft, lineup, *_ in batch:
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
                    before.get(series, ()),
                )
                score_game(drafter, played, score)
            seats_now: dict[str, dict[str, str]] = {}
            for a in draft:
                if a["champion"] and a["kind"] == "pick":
                    locks[series].add(a["champion"])
                    if a["role"] and (p := lineup.get((a["team"], a["champion"]))):
                        seats_now.setdefault(a["team"], {})[a["role"]] = p
                elif a["champion"]:
                    bans[(series, a["team"])].add(a["champion"])
            before[series] = tuple((a["team"], a["champion"]) for a in draft)
            last |= {team: (series, seats) for team, seats in seats_now.items()}
        for drafted in batch:
            counts.add(*drafted)
            score.replies.play(drafted[0])
    if report is not None:
        done = score.report()
        report.spans, report.patches = done.spans, done.patches
    return Evaluation(
        rows=score.rows(),
        by_step=score.by_step(),
        tests=[*score.lanes.notes(), *score.replies.notes()],
        replay=score.replay,
    )


class Named(Tallies):
    def __init__(self, of: Tallies, ids: dict[str, str]) -> None:
        super().__init__()
        self.held, self.home, self.ids = of.held, of.home, ids

    def of(self, kind: str, key: str = "", slot: int = 0) -> Tally:
        return super().of(kind, self.ids.get(key, key) if kind == "own" else key, slot)


def _day(game: dict) -> datetime:
    return game["started_at"].replace(hour=0, minute=0, second=0, microsecond=0)


def _in_order(draft: list[dict]) -> bool:
    first = draft[0]["team"]
    return len(draft) == len(ORDER) and all(
        (a["team"] == first) == (step.slot == "A") for a, step in zip(draft, ORDER, strict=True)
    )


def _previous(
    counts: Counts,
    handles: dict[str, str],
    last: dict[str, tuple[int, dict[str, str]]],
    series: int,
) -> dict[str, dict[str, Past]]:
    return {
        team: {
            role: Past(handles.get(p, p), tuple(counts.player.get(p, ())))
            for role, p in seats.items()
        }
        for team, (of, seats) in last.items()
        if of == series
    }


class DraftLists(Study[tuple[Evaluation, Report]]):
    name = "draft"
    hackathon_only = True

    def run(self, store: Store) -> tuple[Evaluation, Report]:
        report = Report()
        return evaluate(store, report=report), report
