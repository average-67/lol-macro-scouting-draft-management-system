# Do the champions a team bans in a large share of its games get banned again at its next event?
# Event-forward: before each event, the team's flags from every earlier game (8+ games, share of
# 0.3 or more); then each of the team's games in the event scores each flag against the other
# teams' ban rate of the same champion in that event. Scored on the latest season with whole
# series resampled; the share and the games are the rule's, nothing is tuned on the scored season.

from collections import Counter, defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.counters import FLAG_MIN_GAMES, FLAG_SHARE
from lol_draft.core.evidence import Evidence, Rate
from lol_draft.core.stats import cluster_gain
from lol_draft.core.windows import ALL
from lol_draft.schemas.enums import CheckKey, TestStatistic, Unit
from lol_draft.schemas.evaluation import TestNote
from lol_draft.services.rows import TeamGame, team_games

if TYPE_CHECKING:
    from sqlalchemy import Engine

MIN_LATER = 6  # games of the team in the event a flag is scored on


def flag_cells(rows: list[TeamGame]) -> tuple[dict[int, dict[str, list[float]]], set[str]]:
    events: dict[str, list[TeamGame]] = {}
    for r in rows:
        events.setdefault(r.event, []).append(r)
    seen: dict[str, Counter[str]] = defaultdict(Counter)
    played: Counter[str] = Counter()
    out: dict[int, dict[str, list[float]]] = defaultdict(dict)
    teams: set[str] = set()
    for later in events.values():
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
                cells = out[r.season]
                cell = cells.setdefault(r.series, [0.0, 0, 0.0, 0])
                for c in flags:
                    cell[0] += c in r.named("ban")
                    cell[1] += 1
                    cell[2] += (total[c] - own[team][c]) / others
                    cell[3] += 1
        for r in later:
            played[r.team] += 1
            seen[r.team].update(r.named("ban"))
    return out, teams


def flags_test(build: Engine) -> TestNote:
    with build.connect() as conn:
        rows = team_games(conn, ALL)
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
        evidence=Evidence.repeats if span[0] > 0 else Evidence.history,
        statistic=TestStatistic.gain,
        value=round((again - expected) / lines, 4),
        low=round(span[0], 4),
        high=round(span[1], 4),
        baseline=round(expected / lines, 4),
        hit=Rate(x=int(again), n=lines, unit=Unit.bans),
        games=lines,
        clusters=len(clusters),
        teams=len(teams),
        season=season,
    )
