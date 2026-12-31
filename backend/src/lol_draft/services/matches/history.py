from collections import Counter, defaultdict
from dataclasses import dataclass
from typing import TYPE_CHECKING

from lol_draft.core.draft.pools import ROLES
from lol_draft.core.numbers.evidence import Share
from lol_draft.core.windows import ALL
from lol_draft.dao.reads.games import games_by_id, tracked_teams
from lol_draft.dao.reads.objectives import jungle_first_clears
from lol_draft.dao.reads.seats import detail_team_rows
from lol_draft.dao.store import kept
from lol_draft.schemas.enums import FirstThing, GameResult, HistoryHow, Side, StepKind, StepWho
from lol_draft.schemas.matches.history import (
    EarlyGoal,
    HistoryGame,
    HistoryOut,
    HistorySeries,
    HistoryStep,
)
from lol_draft.services.matches.rows import TeamGame, team_games

if TYPE_CHECKING:
    from collections.abc import Collection

    from lol_draft.dao.store import Store


@kept
def series_keys(store: Store) -> dict[int, str]:
    tracked = tracked_teams(store)
    out: dict[int, str] = {}
    taken: Counter[str] = Counter()
    for r in team_games(store, ALL):
        if r.series not in out and r.team in tracked and r.opponent in tracked:
            base = "-".join((r.day, *sorted((r.team, r.opponent))))
            taken[base] += 1
            out[r.series] = base if taken[base] == 1 else f"{base}-{taken[base]}"
    return out


def _game(
    r: TeamGame, theirs: TeamGame, early: list[EarlyGoal], first_clear: str | None, *, detail: bool
) -> HistoryGame:
    red = r.team if r.red else r.opponent
    return HistoryGame(
        game_number=r.number,
        date=r.day,
        patch=r.patch,
        side=Side.red if r.red else Side.blue,
        won=r.won,
        first_pick=r.first_pick,
        detail=detail,
        picks=[r.picks[role] for role in ROLES if role in r.picks],
        players=[r.player_of.get(r.picks[role], "") for role in ROLES if role in r.picks],
        bans=[c for c in r.order.get("ban", []) if c],
        their_picks=[theirs.picks[role] for role in ROLES if role in theirs.picks],
        their_bans=[c for c in theirs.order.get("ban", []) if c],
        steps=[
            HistoryStep(
                step=step,
                kind=StepKind(kind),
                who=StepWho.team if team == r.team else StepWho.opponent,
                side=Side.red if team == red else Side.blue,
                champion=champion,
                role=role if kind == "pick" else None,
            )
            for step, kind, team, champion, role in r.steps
        ],
        first_clear=first_clear,
        early=early,
    )


EARLY = {
    FirstThing.herald: "first_herald",
    FirstThing.dragon: "first_dragon",
    FirstThing.grubs: "first_grubs",
}
LAST = 10


def _early(store: Store, team: str, window: str) -> dict[int, list[EarlyGoal]]:
    mine = [r for r in detail_team_rows(store, window) if r["team"] == team]
    return {
        r["game"]: [
            EarlyGoal(
                first=first,
                before=Share(
                    count=sum(bool(p[column]) for p in mine[max(0, i - LAST) : i]),
                    total=len(mine[max(0, i - LAST) : i]),
                ),
                happened=bool(r[column]),
            )
            for first, column in EARLY.items()
        ]
        for i, r in enumerate(mine)
    }


def _record(matches: list[HistorySeries]) -> tuple[Share, Share]:
    games = [g for m in matches for g in m.games]
    return (
        Share(count=sum(g.won for g in games), total=len(games)),
        Share(count=sum(bool(m.won) for m in matches), total=len(matches)),
    )


def build(
    store: Store, team: str, window: str, replayed: Collection[str] = frozenset()
) -> HistoryOut | None:
    keys = series_keys(store)
    rows = team_games(store, window)
    theirs = {(r.game, r.team): r for r in rows}
    known = games_by_id(store)
    by_series: dict[int, list[TeamGame]] = defaultdict(list)
    for r in rows:
        if r.team == team:
            by_series[r.series].append(r)
    early = _early(store, team, window)
    clears = jungle_first_clears(store)
    matches = []
    for series, played in by_series.items():
        if series not in keys:
            continue
        won = sum(r.won for r in played)
        game = known[played[0].game]
        matches.append(
            HistorySeries(
                key=keys[series],
                date=played[0].day,
                event=played[0].event,
                stage=game["stage"],
                best_of=game["best_of"],
                opponent=played[0].opponent,
                score=Share(count=won, total=len(played)),
                won=None if 2 * won == len(played) else 2 * won > len(played),
                replay=keys[series] in replayed,
                games=[
                    _game(
                        r,
                        theirs[r.game, played[0].opponent],
                        early.get(r.game, []),
                        clears[r.game, team][0]
                        if r.game in early and (r.game, team) in clears
                        else None,
                        detail=bool(known[r.game]["detail"]),
                    )
                    for r in played
                ],
            )
        )
    if not matches:
        return None
    matches.sort(key=lambda m: (m.date, m.key), reverse=True)
    record, series_record = _record(matches)
    return HistoryOut(
        record=record,
        series_record=series_record,
        matches=matches,
    )


def _named(g: HistoryGame, how: HistoryHow | None) -> set[str | None]:
    picks = [s.champion for s in g.steps if s.kind == StepKind.pick and s.who == StepWho.team]
    match how:
        case HistoryHow.picked:
            return set(picks)
        case HistoryHow.first_picked:
            return set(picks[:1])
        case HistoryHow.banned:
            return set(g.bans)
        case HistoryHow.banned_against:
            return set(g.their_bans)
        case HistoryHow.first_clear:
            return {g.first_clear}
        case None:
            return {*g.picks, *g.bans, *g.their_picks, *g.their_bans}


def _of_the_cut(g: HistoryGame, filters: Cut) -> bool:
    return (
        filters.patch in (None, g.patch)
        and filters.side in (None, g.side)
        and filters.game_number in (None, g.game_number)
        and filters.result in (None, GameResult.won if g.won else GameResult.lost)
    )


def _kept(g: HistoryGame, filters: Cut) -> bool:
    if not _of_the_cut(g, filters):
        return False
    if filters.how and filters.champion not in _named(g, filters.how):
        return False
    if filters.player and filters.champion:
        return (filters.champion, filters.player) in zip(g.picks, g.players, strict=True)
    if filters.player:
        return filters.player in g.players
    return not filters.champion or filters.champion in _named(g, filters.how)


@dataclass(frozen=True, slots=True)
class Cut:
    opponent: str | None = None
    champion: str | None = None
    patch: str | None = None
    player: str | None = None
    side: Side | None = None
    result: GameResult | None = None
    how: HistoryHow | None = None
    game_number: int | None = None


def cut(out: HistoryOut, by: Cut) -> HistoryOut:
    if by == Cut():
        return out
    matches = []
    for m in out.matches:
        if by.opponent and m.opponent != by.opponent:
            continue
        games = [g for g in m.games if _kept(g, by)]
        if games:
            matches.append(m.model_copy(update={"games": games}))
    record, series_record = _record(matches)
    return out.model_copy(
        update={"matches": matches, "record": record, "series_record": series_record}
    )
