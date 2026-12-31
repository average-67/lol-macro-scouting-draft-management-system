from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.windows import ALL
from lol_draft.evaluate.base.bootstrap import cluster_gain
from lol_draft.evaluate.base.notes import evidence_of
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.schemas.checks.evaluation import TestBand, TestNote
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.services.matches.rows import team_games

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

SEASONED = 20


def band(number: int) -> str:
    return {1: "G1", 2: "G2"}.get(number, "G3+")


def fresh_cells(rows: list) -> tuple[dict[str, list[int]], dict[int, list[int]], int]:
    played: dict[str, set[str]] = defaultdict(set)
    games: dict[str, int] = defaultdict(int)
    bands: dict[str, list[int]] = {"G1": [0, 0], "G2": [0, 0], "G3+": [0, 0]}
    by_series: dict[int, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    players = set()
    for r in rows:
        name = band(r.number)
        for champion, player in r.player_of.items():
            if games[player] >= SEASONED:
                new = champion not in played[player]
                bands[name][0] += new
                bands[name][1] += 1
                players.add(player)
                if name != "G2":
                    at = 0 if name == "G3+" else 2
                    by_series[r.series][at] += new
                    by_series[r.series][at + 1] += 1
            played[player].add(champion)
            games[player] += 1
    return bands, by_series, len(players)


class Fresh(NoteStudy):
    name = "fresh"

    def note(self, store: Store) -> TestNote:
        bands, by_series, players = fresh_cells(team_games(store, ALL))
        key = CheckKey.fresh_picks
        (late, late_n), (first, first_n) = bands["G3+"], bands["G1"]
        span = cluster_gain([(c[0], c[1], c[2], c[3]) for c in by_series.values()])
        if not late_n or not first_n:
            return TestNote(key=key, evidence=Evidence.untested)
        return TestNote(
            key=key,
            evidence=evidence_of(span),
            statistic=TestStatistic.gain,
            value=round(late / late_n - first / first_n, 4),
            low=None if span is None else round(span[0], 4),
            high=None if span is None else round(span[1], 4),
            hit=Share(count=late, total=late_n),
            league=Share(count=first, total=first_n),
            players=players,
            clusters=len(by_series),
            bands=[
                TestBand(band=name, rate=Share(count=x, total=n))
                for name, (x, n) in bands.items()
                if n
            ],
        )
