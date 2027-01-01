from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.windows import ALL
from lol_draft.evaluate.base.bootstrap import cluster_gain
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.schemas.checks.evaluation import TestNote
from lol_draft.schemas.enums import CheckKey, TestStatistic
from lol_draft.services.champions.pools import BANNED, OPEN, ban_states
from lol_draft.services.matches.rows import TeamGame, team_games

if TYPE_CHECKING:
    from lol_draft.dao.store import Store


def ban_cells(
    rows: list[TeamGame], states: dict[tuple[int, str], dict[str, str]]
) -> dict[int, list[float]]:
    arms: dict[tuple[int | None, str, str], dict[str, list[tuple[int, bool]]]] = defaultdict(
        lambda: {BANNED: [], OPEN: []}
    )
    for r in rows:
        for champion, state in states.get((r.game, r.team), {}).items():
            arms[r.season, r.team, champion][state].append((r.series, r.won))
    out: dict[int, list[float]] = defaultdict(lambda: [0, 0, 0.0])
    for found in arms.values():
        banned, open_ = found[BANNED], found[OPEN]
        if not banned or not open_:
            continue
        rate = sum(won for _, won in open_) / len(open_)
        for series, won in banned:
            cell = out[series]
            cell[0] += won
            cell[1] += 1
            cell[2] += rate
    return out


class BanImpact(NoteStudy):
    name = "ban_impact"

    def note(self, store: Store) -> TestNote:
        cells = list(ban_cells(team_games(store, ALL), ban_states(store)).values())
        x, n, expected = (sum(c[i] for c in cells) for i in range(3))
        span = cluster_gain([(a, int(b), c, int(b)) for a, b, c in cells])
        evidence = Evidence.untested if span is None else Evidence.history
        if span is not None and span[1] < 0:
            evidence = Evidence.repeats
        return TestNote(
            key=CheckKey.ban_impact,
            evidence=evidence,
            statistic=TestStatistic.gain,
            value=round((x - expected) / n, 4) if n else None,
            low=None if span is None else round(span[0], 4),
            high=None if span is None else round(span[1], 4),
            hit=Share(count=int(x), total=int(n)),
            league=Share(count=round(expected), total=int(n)),
            clusters=len(cells),
        )
