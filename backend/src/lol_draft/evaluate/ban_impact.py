# The league line behind the habits `ban_impact`: over every team-game and every champion
# of the lineup's pool (services/pools.py), how often the team won when the opponent banned the
# champion and when it was open. A record, not a forecast; the games are the whole data.

from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence, Rate
from lol_draft.core.stats import cluster_gain
from lol_draft.core.windows import ALL
from lol_draft.schemas.enums import CheckKey, TestStatistic, Unit
from lol_draft.schemas.reference import TestNote
from lol_draft.services.pools import BANNED, ban_states
from lol_draft.services.rows import team_games

if TYPE_CHECKING:
    from sqlalchemy import Engine


def ban_impact_test(build: Engine) -> TestNote:
    with build.connect() as conn:
        rows, states = team_games(conn, ALL), ban_states(conn)
    cells: dict[str, list[int]] = defaultdict(
        lambda: [0, 0, 0, 0]
    )  # series: banned x, n, open x, n
    games: dict[str, list[set[str]]] = defaultdict(lambda: [set(), set()])
    for r in rows:
        for state in states.get((r.game, r.team), {}).values():
            cell = cells[r.series]
            offset = 0 if state == BANNED else 2
            cell[offset] += r.won
            cell[offset + 1] += 1
            games[r.series][offset // 2].add(r.game)
    banned = Rate(
        x=sum(c[0] for c in cells.values()), n=sum(c[1] for c in cells.values()), unit=Unit.chances
    ).with_game_samples(sum(len(c[0]) for c in games.values()))
    open_ = Rate(
        x=sum(c[2] for c in cells.values()), n=sum(c[3] for c in cells.values()), unit=Unit.chances
    ).with_game_samples(sum(len(c[1]) for c in games.values()))
    span = cluster_gain([(c[0], c[1], c[2], c[3]) for c in cells.values()])
    gain = round(banned.x / banned.n - open_.x / open_.n, 4) if banned.n and open_.n else None
    # a ban that hurts the team would show as a gain range below 0
    evidence = Evidence.untested if span is None else Evidence.history
    if span is not None and span[1] < 0:
        evidence = Evidence.repeats
    return TestNote(
        key=CheckKey.ban_impact,
        evidence=evidence,
        statistic=TestStatistic.gain,
        value=gain,
        low=None if span is None else round(span[0], 4),
        high=None if span is None else round(span[1], 4),
        hit=banned,
        league=open_,
    )
