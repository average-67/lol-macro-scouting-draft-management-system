from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence
from lol_draft.core.numbers.stats import shrink_mean
from lol_draft.core.windows import ALL
from lol_draft.dao.reads.seats import detail_team_rows
from lol_draft.evaluate.base.bootstrap import cluster_bootstrap
from lol_draft.evaluate.base.notes import evidence_of
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.services.game.objectives import K, measured

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

MIN_HISTORY = 8
MIN_LINE_GAMES = 100


def dragon_cells(rows: list[dict]) -> tuple[dict[int, dict[int, list[float]]], int]:
    rows = [r for r in rows if r["dragon_share"] is not None]
    events: dict[str, list[dict]] = {}
    for r in rows:
        events.setdefault(r["event"], []).append(r)
    seen: dict[str, list[float]] = defaultdict(lambda: [0.0, 0])
    result: dict[bool, list[float]] = {True: [0.0, 0], False: [0.0, 0]}
    out: dict[int, dict[int, list[float]]] = defaultdict(dict)
    teams = set()
    taken = 0
    for later in events.values():
        cut = later[0]["started_at"]
        while taken < len(rows) and rows[taken]["started_at"] < cut:
            r = rows[taken]
            taken += 1
            if sum(n for _, n in result.values()) >= MIN_LINE_GAMES:
                s, n = result[bool(r["win"])]
                seen[r["team"]][0] += r["dragon_share"] - (s / n if n else 0.0)
                seen[r["team"]][1] += 1
            result[bool(r["win"])][0] += r["dragon_share"]
            result[bool(r["win"])][1] += 1
        known = sum(n for _, n in result.values()) >= MIN_LINE_GAMES
        line = {w: (s / n if n else 0.0) for w, (s, n) in result.items()}
        for r in later if known else []:
            residual = r["dragon_share"] - line[bool(r["win"])]
            history = seen[r["team"]]
            if history[1] >= MIN_HISTORY:
                teams.add(r["team"])
                predicted = shrink_mean(history[0] / history[1], int(history[1]), 0.0, K["dragon"])
                cell = out[r["season"] or 0].setdefault(r["series"], [0.0, 0])
                cell[0] += residual**2 - (residual - predicted) ** 2
                cell[1] += 1
    return out, len(teams)


class DragonEvents(NoteStudy):
    name = "dragon_events"

    def note(self, store: Store) -> TestNote:
        rows = measured(detail_team_rows(store, ALL))
        cells, teams = dragon_cells(rows)
        key = CheckKey.macro_dragon_share
        if not cells:
            return TestNote(key=key, evidence=Evidence.untested)
        season = max(cells)
        clusters = [(c[0], int(c[1])) for c in cells[season].values()]
        span = cluster_bootstrap(clusters)
        games = sum(n for _, n in clusters)
        if span is None or not games:
            return TestNote(key=key, evidence=Evidence.untested, season=season)
        return TestNote(
            key=key,
            evidence=evidence_of(span),
            statistic=TestStatistic.gain,
            value=round(sum(x for x, _ in clusters) / games, 6),
            low=round(span[0], 6),
            high=round(span[1], 6),
            games=games,
            clusters=len(clusters),
            teams=teams,
            season=season,
        )
