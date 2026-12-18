from collections import defaultdict
from dataclasses import dataclass
from typing import TYPE_CHECKING

from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import Evidence, Rate
from lol_draft.core.windows import ALL
from lol_draft.schemas.enums import Side, Unit
from lol_draft.schemas.history import HistoryGame, HistoryOut, HistorySeries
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


def _game(r: TeamGame, theirs: TeamGame) -> HistoryGame:
    return HistoryGame(
        number=r.number,
        date=r.day,
        patch=r.patch,
        side=Side.red if r.red else Side.blue,
        won=r.won,
        first_pick=r.first_pick,
        picks=[r.picks[role] for role in ROLES if role in r.picks],
        bans=[c for c in r.order.get("ban", []) if c],
        their_picks=[theirs.picks[role] for role in ROLES if role in theirs.picks],
        their_bans=[c for c in theirs.order.get("ban", []) if c],
    )


def _record(matches: list[HistorySeries]) -> tuple[Rate, Rate]:
    games = [g for m in matches for g in m.games]
    return (
        Rate(x=sum(g.won for g in games), n=len(games), unit=Unit.games),
        Rate(x=sum(m.won for m in matches), n=len(matches), unit=Unit.series),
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
    matches = []
    for series, played in by_series.items():
        if series not in keys:  # a team whose slug another team took
            continue
        won = sum(r.won for r in played)
        matches.append(
            HistorySeries(
                key=keys[series],
                date=played[0].day,
                event=played[0].event,
                opponent=slugs[played[0].opponent],
                score=Rate(x=won, n=len(played), unit=Unit.games),
                won=2 * won > len(played),
                replay=keys[series] in replayed,
                games=[_game(r, theirs[r.game, played[0].opponent]) for r in played],
            )
        )
    if not matches:
        return None
    matches.sort(key=lambda m: (m.date, m.key), reverse=True)
    record, series_record = _record(matches)
    return HistoryOut(
        evidence=Evidence.history,
        record=record,
        series_record=series_record,
        matches=matches,
    )


def _has(g: HistoryGame, champion: str) -> bool:
    return champion in (*g.picks, *g.bans, *g.their_picks, *g.their_bans)


# the stored answer cut to an opponent, a champion on either side's picks or bans, a patch; the
# series scores keep the games of the whole window
def cut(
    out: HistoryOut, opponent: str | None, champion: str | None, patch: str | None
) -> HistoryOut:
    if not (opponent or champion or patch):
        return out
    kept = []
    for m in out.matches:
        if opponent and m.opponent != opponent:
            continue
        games = [
            g
            for g in m.games
            if (not champion or _has(g, champion)) and (not patch or g.patch == patch)
        ]
        if games:
            kept.append(m.model_copy(update={"games": games}))
    record, series_record = _record(kept)
    return out.model_copy(
        update={"matches": kept, "record": record, "series_record": series_record}
    )
