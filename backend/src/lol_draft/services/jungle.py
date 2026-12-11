from math import comb
from typing import TYPE_CHECKING, Any

from lol_draft.core.evidence import Rate
from lol_draft.schemas.enums import JungleVerdict, Side, Unit
from lol_draft.schemas.jungle import BySide, FollowUp, JungleOut
from lol_draft.services.rows import latest_home, team_rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

type Row = dict[str, Any]

# 25 jungle test: a team's own start rate is league context; reliability 0.5 needs 66-81 games, so
# only a season of 30+ games that passes BH at 5% across its league-season's teams gets a verdict
VERDICT_GAMES = 30
FDR = 0.05


# Benjamini-Hochberg q-values.
def bh(pvalues: list[float]) -> list[float]:
    m = len(pvalues)
    order = sorted(range(m), key=lambda index: pvalues[index])
    q = [0.0] * m
    running = 1.0
    for rank in range(m, 0, -1):
        ordered_index = order[rank - 1]
        running = min(running, pvalues[ordered_index] * m / rank)
        q[ordered_index] = running
    return q


# exact two-sided binomial p-value: outcomes no more likely than x
def binom_two_sided(x: int, n: int, p: float) -> float:
    probs = [comb(n, k) * p**k * (1 - p) ** (n - k) for k in range(n + 1)]
    return min(1.0, sum(q for q in probs if q <= probs[x] * (1 + 1e-9)))


def _rate(
    rows: list[Row],
    *,
    column: str = "jungle_top_start",
    value: object = True,
    unit: Unit = Unit.team_games,
) -> Rate:
    return Rate(x=sum(r[column] == value for r in rows), n=len(rows), unit=unit).with_game_samples(
        len({r["game"] for r in rows})
    )


# each team of the league-season against the expected count from its games' split x side rates
def verdicts(cell: list[Row], min_games: int = VERDICT_GAMES) -> dict[str, JungleVerdict]:
    base: dict[tuple[str, str], list[bool]] = {}
    for r in cell:
        base.setdefault((r["split"], r["side"]), []).append(r["jungle_top_start"])
    rate = {k: sum(v) / len(v) for k, v in base.items()}
    teams: dict[str, list[Row]] = {}
    for r in cell:
        teams.setdefault(r["team"], []).append(r)
    names = sorted(teams)
    tests = []
    for team in names:
        rows = teams[team]
        p = sum(rate[r["split"], r["side"]] for r in rows) / len(rows)
        x = sum(r["jungle_top_start"] for r in rows)
        tests.append((x, len(rows), p))
    q = bh([binom_two_sided(x, n, p) for x, n, p in tests])
    out = {}
    for team, (x, n, p), qv in zip(names, tests, q, strict=True):
        out[team] = JungleVerdict.like_league
        if n >= min_games and qv < FDR:
            out[team] = JungleVerdict.more_top if x / n > p else JungleVerdict.more_bottom
    return out


def _known(conn: Connection, window: str) -> list[Row]:
    return [r for r in team_rows(conn, window) if r["jungle_top_start"] is not None]


# A split-only team share is never a habit (25 jungle test), so read the whole season.
def build(conn: Connection, team: str, window: str) -> JungleOut | None:
    mine = [r for r in _known(conn, window) if r["team"] == team]
    if not mine:
        return None
    last = latest_home(mine)
    rows = _known(conn, str(last["season"]))
    split = [r for r in rows if r["split"] == last["split"]]
    cell = [r for r in rows if r["league"] == last["league"] and r["season"] == last["season"]]
    scuttle = [r for r in cell if r["scuttle_side"] is not None]
    return JungleOut(
        split=last["split"],
        league=BySide(**{s: _rate([r for r in split if r["side"] == s]) for s in Side}),
        team=_rate([r for r in cell if r["team"] == team], unit=Unit.games),
        verdict=verdicts(cell).get(team, JungleVerdict.like_league),
        follow_up=FollowUp(
            top_start=_rate(
                [r for r in scuttle if r["jungle_top_start"]], column="scuttle_side", value="bot"
            ),
            bottom_start=_rate(
                [r for r in scuttle if not r["jungle_top_start"]],
                column="scuttle_side",
                value="top",
            ),
        ),
    )
