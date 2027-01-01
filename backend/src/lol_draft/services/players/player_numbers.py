from collections import Counter, defaultdict
from statistics import fmean
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft.pools import ROLES
from lol_draft.core.numbers.evidence import Share
from lol_draft.core.numbers.order import ranked
from lol_draft.dao.reads.macro import assist_pairs
from lol_draft.dao.reads.seats import player_rows
from lol_draft.dao.store import kept
from lol_draft.schemas.enums import NumberKey, Role
from lol_draft.schemas.players import AssistPair, PlayerNumber, Stay

if TYPE_CHECKING:
    from collections.abc import Callable

    from lol_draft.dao.store import Store

type Row = dict[str, Any]
type Sums = dict[tuple[str, str | None], list[float]]


def _ratio(top: str, bottom: str) -> Callable[[Row], float | None]:
    return lambda r: r[top] / r[bottom] if r[top] is not None and r[bottom] else None


def _kill_share(r: Row) -> float | None:
    return (r["kills"] + r["assists"]) / r["team_kills"] if r["team_kills"] else None


MEASURES: dict[NumberKey, Callable[[Row], float | None]] = {
    NumberKey.kills: lambda r: r["kills"],
    NumberKey.deaths: lambda r: r["deaths"],
    NumberKey.assists: lambda r: r["assists"],
    NumberKey.gold_per_min: _ratio("gold", "minutes"),
    NumberKey.kill_share: _kill_share,
    NumberKey.damage_taken_per_min: _ratio("damage_taken", "minutes"),
    NumberKey.enemy_half: lambda r: r["enemy_half"],
}


@kept
def _sums(store: Store, window: str) -> dict[NumberKey, Sums]:
    out: dict[NumberKey, Sums] = {k: defaultdict(lambda: [0.0, 0]) for k in MEASURES}
    for r in player_rows(store, window):
        for key, measure in MEASURES.items():
            if (value := measure(r)) is None:
                continue
            for team in (None, r["blue"], r["red"]):
                cell = out[key][r["role"], team]
                cell[0] += value
                cell[1] += 1
    return out


def numbers(store: Store, window: str, team: str, role: str, mine: list[Row]) -> list[PlayerNumber]:
    out = []
    for key, sums in _sums(store, window).items():
        values = [v for r in mine if (v := MEASURES[key](r)) is not None]
        total, met = sums[role, None], sums[role, team]
        if values and total[1] > met[1]:
            league = (total[0] - met[0]) / (total[1] - met[1])
            out.append(
                PlayerNumber(
                    number=key,
                    value=round(fmean(values), 3),
                    league=round(league, 3),
                    games=len(values),
                )
            )
    return out


def assists(store: Store, team: str, rows: list[Row], five: list[str]) -> list[AssistPair]:
    found = assist_pairs(store, team, sorted({r["game"] for r in rows}))
    name = {r["player"]: r["name"] for r in rows}
    kills: Counter[str] = Counter()
    for r in rows:
        kills[r["player"]] += r["kills"]
    return [
        AssistPair(
            killer=name[killer],
            assister=name[assister],
            kills=Share(count=found.get((killer, assister), 0), total=kills[killer]),
        )
        for killer in five
        for assister in five
        if killer != assister and kills[killer]
    ]


def roster(rows: list[Row]) -> list[Stay]:
    team_games = len({r["game"] for r in rows})
    by_player: dict[str, list[Row]] = defaultdict(list)
    for r in rows:
        if r["role"]:
            by_player[r["player"]].append(r)
    stays = [
        Stay(
            name=mine[-1]["name"],
            role=Role(ranked(Counter(r["role"] for r in mine), 1)[0][0]),
            first=mine[0]["started_at"].date().isoformat(),
            last=mine[-1]["started_at"].date().isoformat(),
            games=Share(count=len(mine), total=team_games),
        )
        for mine in by_player.values()
    ]
    stays.sort(key=lambda s: (s.last, s.games.count, s.name), reverse=True)
    return sorted(stays, key=lambda s: ROLES.index(s.role))
