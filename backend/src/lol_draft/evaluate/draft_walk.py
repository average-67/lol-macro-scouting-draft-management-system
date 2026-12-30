# The walk behind the draft-list tests. A coach knows the starting five before the draft. The
# weights come from the starter games of 2025 (scripts/fit_draft_lists.py); the list length was
# chosen on 2026 games.

from collections import defaultdict
from datetime import UTC, datetime
from itertools import groupby
from typing import TYPE_CHECKING

from lol_draft.core.draft import ORDER
from lol_draft.core.tally import Tallies, Tally
from lol_draft.dao.build_reads.drafts import seen
from lol_draft.dao.counters import CounterDao
from lol_draft.evaluate.draft_lists import score_game
from lol_draft.evaluate.draft_score import Report, Score
from lol_draft.evaluate.lane_flag import LaneCuts, lane_gold
from lol_draft.evaluate.played import Past, Played
from lol_draft.schemas.evaluation import Evaluation
from lol_draft.services.draft.counter_rows import counter_rows
from lol_draft.services.draft.counts import Counts, games_in_order
from lol_draft.services.draft.scoring import Drafter

if TYPE_CHECKING:
    from sqlalchemy import Engine

CHOSEN_FROM = datetime(2025, 7, 1, tzinfo=UTC)


def evaluate(
    build: Engine, start: datetime = CHOSEN_FROM, report: Report | None = None
) -> Evaluation:
    with build.connect() as conn:
        t = seen(conn)
    counts = Counts()
    handles = {p["player"]: p["name"] for p in t.players}
    ids = {name: player for player, name in handles.items()}
    game_of = {g["game"]: g for g in t.games}
    locks: dict[str, set[str]] = defaultdict(set)
    bans: dict[tuple[str, str], set[str]] = defaultdict(set)
    last: dict[str, tuple[str, dict[str, str]]] = {}  # team -> series, role -> player of its game
    before: dict[str, tuple[tuple[str, str | None], ...]] = {}  # series -> its latest draft
    lanes = lane_gold(t.players)
    lane_cuts = LaneCuts(t.players)
    score = Score()
    ordered = games_in_order(t)
    # day walk-forward: a game is scored on the games of the days before it, so the meta and team
    # tables are rebuilt once a day, not once a game (16k games made per-game rebuilds take hours)
    for day, tied in groupby(ordered, key=lambda pair: _day(game_of[pair[0][0]["game"]])):
        batch = list(tied)
        season = game_of[batch[0][0][0]["game"]]["season"]
        # the lists of this batch read only the teams that play in it
        playing = {a["team"]: a["team"] for draft, *_ in batch for a in draft}
        read = CounterDao.from_rows(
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
    if report is not None:
        done = score.report()
        report.spans, report.patches = done.spans, done.patches
    return Evaluation(
        rows=score.rows(), by_step=score.by_step(), tests=score.lanes.notes(), replay=score.replay
    )


# the walk's own counts under the players' names, as the served lists ask for them
class Named(Tallies):
    def __init__(self, of: Tallies, ids: dict[str, str]) -> None:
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
