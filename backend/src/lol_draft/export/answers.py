from collections import Counter
from typing import TYPE_CHECKING

from sqlalchemy import func, or_, select

from lol_draft.core.floor import MIN_GAMES, one_game
from lol_draft.core.windows import META_GAMES, patch_key, patch_version, slug
from lol_draft.dao.build_schema import games
from lol_draft.schemas.catalog import FilterEntry, Filters
from lol_draft.services.rows import ALL

if TYPE_CHECKING:
    from sqlalchemy import Connection, Row


def health_facts(conn: Connection) -> dict[str, object]:
    count = conn.execute(select(func.count()).select_from(games)).scalar_one()
    latest = select(games.c.event).order_by(games.c.started_at.desc(), games.c.game).limit(1)
    return {
        "data_cut": conn.execute(latest).scalar_one_or_none() or "",
        "games": count,
    }


def seasons(conn: Connection) -> list[int]:
    query = select(games.c.season).distinct().where(games.c.season.is_not(None))
    return sorted(conn.execute(query).scalars())


def _games(conn: Connection, team: str) -> list[Row]:
    query = (
        select(games.c.game, games.c.season, games.c.event, games.c.patch)
        .where(or_(games.c.blue == team, games.c.red == team))
        .order_by(games.c.started_at.desc(), games.c.game)
    )
    return list(conn.execute(query))


# every list newest first: values in the order of their latest game
def filters(conn: Connection, team: str) -> Filters:
    mine = _games(conn, team)

    def entries(column: str) -> list[FilterEntry]:
        counts = Counter(str(getattr(r, column)) for r in mine)
        return [FilterEntry(value=v, games=n) for v, n in counts.items() if n >= MIN_GAMES]

    season_entries, events = entries("season"), entries("event")
    keys = event_slugs(events, {ALL, *(entry.value for entry in season_entries)})
    windows = [FilterEntry(value=ALL, games=len(mine)), *season_entries]
    windows += [e.model_copy(update={"value": keys[e.value]}) for e in events]
    published = [{r.game for r in mine}]
    published += [{r.game for r in mine if str(r.season) == e.value} for e in season_entries]
    published += [{r.game for r in mine if r.event == e.value} for e in events]
    meta = _meta(mine, published)
    return Filters(
        seasons=season_entries,
        events=events,
        patches=entries("patch"),
        windows=[meta, *windows] if meta else windows,
        meta=meta,
    )


# the team's latest patches until META_GAMES games, widened by a patch while it or a window it
# sits in would differ from the other by one game (docs/decisions.md, 4)
def _meta(mine: list[Row], published: list[set[str]]) -> FilterEntry | None:
    played = [r for r in mine if r.patch]
    newest = sorted({r.patch for r in played}, key=patch_version, reverse=True)
    for first in newest:
        low, high = patch_version(first), patch_version(newest[0])
        games = {r.game for r in played if low <= patch_version(r.patch) <= high}
        if len(games) >= META_GAMES and not any(
            _one_left(games, w) or _one_left(w, games) for w in published
        ):
            return FilterEntry(value=patch_key(first, newest[0]), games=len(games))
    return None


def _one_left(part: set[str], whole: set[str]) -> bool:
    return part <= whole and one_game(len(whole - part))


def event_slugs(events: list[FilterEntry], reserved: set[str] | None = None) -> dict[str, str]:
    used = set(reserved or ())
    out = {}
    for event in sorted(events, key=lambda e: e.value):
        base = slug(event.value)
        key, suffix = base, 2
        while key in used:
            key = f"{base}-{suffix}"
            suffix += 1
        out[event.value] = key
        used.add(key)
    return out


def event_games(conn: Connection, team: str) -> Counter[tuple[str, str]]:
    return Counter((str(r.season), r.event) for r in _games(conn, team))
