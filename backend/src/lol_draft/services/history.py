from collections import defaultdict
from dataclasses import dataclass
from typing import TYPE_CHECKING

from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import Share
from lol_draft.core.windows import ALL
from lol_draft.dao.build_reads.objectives import jungle_first_clears
from lol_draft.dao.build_reads.units import detail_team_rows
from lol_draft.schemas.enums import FirstThing, GameResult, HistoryHow, Side, StepKind, StepWho
from lol_draft.schemas.history import EarlyGoal, HistoryGame, HistoryOut, HistorySeries, HistoryStep
from lol_draft.services.rows import TeamGame, team_games

if TYPE_CHECKING:
    from sqlalchemy import Connection


# series (GRID id) -> `date-team-team`: the date of the first game and both slugs in alphabetical
# order, numbered from 2 when the same pair met again that day. Read over every game, so a
# window that cuts a series keeps its key; a series of a team without a slug of its own has none.
# `slugs`: team GRID id -> slug.
def series_keys(conn: Connection, slugs: dict[str, str]) -> dict[str, str]:
    out: dict[str, str] = {}
    taken: dict[str, int] = defaultdict(int)
    for r in team_games(conn, ALL):
        if r.series not in out and r.team in slugs and r.opponent in slugs:
            pair = sorted((slugs[r.team], slugs[r.opponent]))
            base = f"{r.day}-{pair[0]}-{pair[1]}"
            taken[base] += 1
            out[r.series] = base if taken[base] == 1 else f"{base}-{taken[base]}"
    return out


def _game(
    r: TeamGame, theirs: TeamGame, early: list[EarlyGoal], first_clear: str | None
) -> HistoryGame:
    red = r.team if r.red else r.opponent
    return HistoryGame(
        game_number=r.number,
        date=r.day,
        patch=r.patch,
        side=Side.red if r.red else Side.blue,
        won=r.won,
        first_pick=r.first_pick,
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


# the team's early goals per game: its take rate over its last 10 games of the window before it
def _early(conn: Connection, team: str, window: str) -> dict[str, list[EarlyGoal]]:
    mine = [r for r in detail_team_rows(conn, window) if r["team"] == team]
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
        Share(count=sum(m.won for m in matches), total=len(matches)),
    )


# what names a series and its teams outside the build: team id -> slug, series (GRID id) -> key,
# and the keys the replay holds
@dataclass(frozen=True, slots=True)
class Names:
    slugs: dict[str, str]
    keys: dict[str, str]
    replayed: frozenset[str] = frozenset()


# `team`'s series in the window, newest first
def build(conn: Connection, team: str, window: str, names: Names) -> HistoryOut | None:
    slugs, keys, replayed = names.slugs, names.keys, names.replayed
    rows = team_games(conn, window)
    theirs = {(r.game, r.team): r for r in rows}
    by_series: dict[str, list[TeamGame]] = defaultdict(list)
    for r in rows:
        if r.team == team:
            by_series[r.series].append(r)
    early = _early(conn, team, window)
    clears = jungle_first_clears(conn, window)
    matches = []
    for series, played in by_series.items():
        if series not in keys:  # an opponent without a page has no slug
            continue
        won = sum(r.won for r in played)
        matches.append(
            HistorySeries(
                key=keys[series],
                date=played[0].day,
                event=played[0].event,
                opponent=slugs[played[0].opponent],
                score=Share(count=won, total=len(played)),
                won=2 * won > len(played),
                replay=keys[series] in replayed,
                games=[
                    _game(
                        r,
                        theirs[r.game, played[0].opponent],
                        early.get(r.game, []),
                        clears[r.game, team][0]
                        if r.game in early and (r.game, team) in clears
                        else None,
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


# the champions of a game a `how` counts, the way /habits and `first_clears` count them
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


# `player` and `champion` together: the player played that champion; `player` alone: played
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
    how: HistoryHow | None = None  # what the team did with `champion`
    game_number: int | None = None


# the stored answer cut to an opponent, a champion on either side's picks or bans (with `player`:
# one he played; with `how`: what the team did with it), a patch, a player, a side, a game, a
# result; the series scores keep the games of the whole window
def cut(out: HistoryOut, by: Cut) -> HistoryOut:
    if by == Cut():
        return out
    kept = []
    for m in out.matches:
        if by.opponent and m.opponent != by.opponent:
            continue
        games = [g for g in m.games if _kept(g, by)]
        if games:
            kept.append(m.model_copy(update={"games": games}))
    record, series_record = _record(kept)
    return out.model_copy(
        update={"matches": kept, "record": record, "series_record": series_record}
    )
