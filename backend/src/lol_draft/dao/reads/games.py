from typing import TYPE_CHECKING, Any

from sqlalchemy import func, select

from lol_draft.core.windows import ALL, patch_range, patch_version, split_scope
from lol_draft.dao import tables as t
from lol_draft.dao.store import kept

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

type Row = dict[str, Any]


@kept
def games(store: Store) -> list[Row]:
    query = select(t.games).where(store.in_scope(t.games))
    return store.dicts(query.order_by(t.games.c.started_at, t.games.c.game_number, t.games.c.game))


@kept
def games_by_id(store: Store) -> dict[int, Row]:
    return {g["game"]: g for g in games(store)}


@kept
def games_of(store: Store) -> dict[str, list[Row]]:
    found: dict[str, list[Row]] = {}
    for g in games(store):
        for team in (g["blue"], g["red"]):
            found.setdefault(team, []).append(g)
    return found


@kept
def window_games(store: Store, window: str) -> frozenset[int]:
    scope, patches = split_scope(window)
    if patches:
        return window_games(store, scope) & window_games(store, patches)
    found = games(store)
    if window == ALL:
        pass
    elif window.isdigit():
        found = [g for g in found if g["season"] == int(window)]
    elif span := patch_range(window):
        found = [g for g in found if g["patch"] and span[0] <= patch_version(g["patch"]) <= span[1]]
    else:
        found = [g for g in found if g["event_key"] == window]
    return frozenset(g["game"] for g in found)


def in_window(store: Store, window: str, rows: list[Row]) -> list[Row]:
    if window == ALL:
        return rows
    wanted = window_games(store, window)
    return [r for r in rows if r["game"] in wanted]


def seasons(store: Store) -> list[int]:
    return sorted({g["season"] for g in games(store)})


def latest_event(store: Store) -> str | None:
    found = games(store)
    return found[-1]["event"] if found else None


@kept
def team_facts(store: Store) -> dict[str, Row]:
    played = games_of(store)
    found = store.dicts(select(t.teams).where(t.teams.c.tracked))
    return {row["team"]: row for row in found if row["team"] in played}


@kept
def tracked_teams(store: Store) -> dict[str, str]:
    return {team: row["name"] for team, row in team_facts(store).items()}


@kept
def player_places(store: Store) -> dict[str, Row]:
    found = store.dicts(select(t.players).order_by(t.players.c.player))
    return {row.pop("player"): row for row in found}


@kept
def planned_matches(store: Store) -> list[Row]:
    c = t.planned.c
    return store.dicts(select(t.planned).order_by(c.started_at, c.team_1))


@kept
def champion_names(store: Store) -> list[str]:
    champion = t.draft.c.champion
    query = select(champion).distinct().where(champion.is_not(None), store.in_scope(t.draft))
    return sorted(name for (name,) in store.rows(query))


@kept
def champion_presence(store: Store) -> list[Row]:
    games_, draft = t.games.c, t.draft.c
    known = (games_.league.is_not(None), games_.patch.is_not(None), store.in_scope(t.games))
    drafted = select(draft.game).where(draft.champion.is_not(None))
    played = (
        select(games_.league, games_.patch, func.count().label("games"))
        .where(*known, games_.game.in_(drafted))
        .group_by(games_.league, games_.patch)
        .subquery()
    )
    query = (
        select(
            games_.league,
            games_.patch,
            draft.champion,
            func.count().filter(draft.kind == "pick").label("picked"),
            func.count().filter(draft.kind == "ban").label("banned"),
            played.c.games,
        )
        .join_from(t.games, t.draft, draft.game == games_.game)
        .join(played, (played.c.league == games_.league) & (played.c.patch == games_.patch))
        .where(*known, draft.champion.is_not(None))
        .group_by(games_.league, games_.patch, draft.champion, played.c.games)
        .order_by(games_.league, games_.patch, draft.champion)
    )
    return store.dicts(query)
