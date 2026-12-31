from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.draft.counters import FLAG_MIN_GAMES, FLAG_SHARE
from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.windows import ALL
from lol_draft.evaluate.base.bootstrap import cluster_gain
from lol_draft.evaluate.base.notes import evidence_of
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.evaluate.base.walk import by_event
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.services.matches.rows import TeamGame, team_games

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

MIN_LATER = 6


def flag_cells(rows: list[TeamGame]) -> tuple[dict[int, dict[int, list[float]]], set[str]]:
    seen: dict[str, Counter[str]] = defaultdict(Counter)
    played: Counter[str] = Counter()
    out: dict[int, dict[int, list[float]]] = defaultdict(dict)
    teams: set[str] = set()
    for earlier, later in by_event(rows):
        for r in earlier:
            played[r.team] += 1
            seen[r.team].update(r.named("ban"))
        total = Counter(c for r in later for c in r.named("ban"))
        own: dict[str, Counter[str]] = defaultdict(Counter)
        games: Counter[str] = Counter()
        for r in later:
            games[r.team] += 1
            own[r.team].update(r.named("ban"))
        for team, n in games.items():
            if n < MIN_LATER or played[team] < FLAG_MIN_GAMES or len(later) - n <= 0:
                continue
            flags = [c for c, x in seen[team].items() if x / played[team] >= FLAG_SHARE]
            if not flags:
                continue
            teams.add(team)
            others = len(later) - n
            for r in (r for r in later if r.team == team):
                cells = out[r.season or 0]
                cell = cells.setdefault(r.series, [0.0, 0, 0.0, 0])
                for c in flags:
                    cell[0] += c in r.named("ban")
                    cell[1] += 1
                    cell[2] += (total[c] - own[team][c]) / others
                    cell[3] += 1
    return out, teams


class Flags(NoteStudy):
    name = "flags"

    def note(self, store: Store) -> TestNote:
        rows = team_games(store, ALL)
        cells, teams = flag_cells(rows)
        if not cells:
            return TestNote(key=CheckKey.ban_flags, evidence=Evidence.untested)
        season = max(cells)
        clusters = [(c[0], int(c[1]), c[2], int(c[3])) for c in cells[season].values()]
        again, lines = sum(c[0] for c in clusters), sum(c[1] for c in clusters)
        expected = sum(c[2] for c in clusters)
        span = cluster_gain(clusters)
        if span is None or not lines:
            return TestNote(key=CheckKey.ban_flags, evidence=Evidence.untested, season=season)
        return TestNote(
            key=CheckKey.ban_flags,
            evidence=evidence_of(span),
            statistic=TestStatistic.gain,
            value=round((again - expected) / lines, 4),
            low=round(span[0], 4),
            high=round(span[1], 4),
            baseline=round(expected / lines, 4),
            hit=Share(count=int(again), total=lines),
            league=Share(count=round(expected), total=lines),
            games=lines,
            clusters=len(clusters),
            teams=len(teams),
            season=season,
        )
