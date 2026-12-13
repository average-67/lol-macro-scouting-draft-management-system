# Every team feature rereads the same window during export, so each read is kept.
# shortcut: kept per (connection, window) until `clear()`; fine for one export run, revisit if the
# services ever answer live requests

from collections import Counter, defaultdict
from dataclasses import dataclass, field
from functools import cache
from typing import TYPE_CHECKING, Any

from sqlalchemy import and_, or_, select, true

from lol_draft.core.windows import (
    LAST,
    SCOPE_SEP,
    TEAM_SEP,
    last_n,
    patch_range,
    patch_version,
    slug,
)
from lol_draft.dao.build_schema import draft, games, players, teams
from lol_draft.schemas.enums import Side
from lol_draft.services.reads import per_run

if TYPE_CHECKING:
    from datetime import datetime

    from sqlalchemy import ColumnElement, Connection, Table

ALL = "all"
MIN_MINUTES = 10  # 14-wards: map play counts games of 10:00 or longer
SPOTS = {"ward_spots", "kill_spots", "death_spots", "ward_grid", "early_grid", "source"}
GAME_COLUMNS = ("series", "league", "split", "event", "season")


# a window key: "all", a season year, a patch range or an event slug (as in /api/filters), or
# a season or event with a patch range ("2026~patches-16.1-16.2")
def in_window(conn: Connection, window: str) -> ColumnElement[bool]:
    if window.startswith(LAST):
        return last_games(conn, window)
    scope, sep, patches = window.partition(SCOPE_SEP)
    if sep:
        return and_(in_window(conn, scope), in_window(conn, patches))
    if window == ALL:
        return true()
    if window.isdigit():
        return games.c.season == int(window)
    if span := patch_range(window):
        found = conn.execute(select(games.c.patch).distinct()).scalars()
        return games.c.patch.in_(
            [p for p in found if p is not None and span[0] <= patch_version(p) <= span[1]]
        )
    events = conn.execute(select(games.c.event).distinct()).scalars()
    return games.c.event.in_([e for e in events if e is not None and slug(e) == window])


# "last-10@<team id>": the team's latest games, and the other games of the latest season they
# fall in without the team's own games outside them (the league baseline)
def last_games(conn: Connection, window: str) -> ColumnElement[bool]:
    key, _, team = window.partition(TEAM_SEP)
    mine = or_(games.c.blue == team, games.c.red == team)
    order = (games.c.started_at.desc(), games.c.game_number.desc(), games.c.game)
    found = conn.execute(
        select(games.c.game, games.c.season).where(mine).order_by(*order).limit(last_n(key) or 0)
    ).all()
    season = max((s for _, s in found if s is not None), default=None)
    chosen = games.c.game.in_([g for g, _ in found])
    return or_(chosen, and_(games.c.season == season, ~mine))


# a cross-conference event puts two conferences in one cell: never a team's home league (11 S5)
def latest_home(rows: list[dict[str, Any]]) -> dict[str, Any]:
    home = [r for r in rows if "Cross-Conference" not in (r["league"] or "")]
    return (home or rows)[-1]


@dataclass
class TeamGame:
    game: str
    team: str
    opponent: str
    event: str
    season: int
    number: int
    red: bool
    won: bool
    first_pick: bool
    after_loss: bool  # lost the previous game of the series
    after_win: bool  # won the previous game of the series
    locked: set[str]  # picked in an earlier game of the series
    series: str
    taken: dict[str, int] = field(default_factory=dict)  # champion -> seq, either team
    own: dict[tuple[str, int], set[str]] = field(default_factory=dict)  # (kind, phase) -> champions
    role_seq: dict[str, int] = field(default_factory=dict)  # role -> this team's pick seq
    picks: dict[str, str] = field(default_factory=dict)  # role -> champion
    order: dict[str, list[str | None]] = field(default_factory=dict)  # kind -> own actions in order
    player_of: dict[str, str] = field(default_factory=dict)  # own picked champion -> player

    def present(self, champion: str) -> bool:
        return any(champion in cs for cs in self.own.values())


@dataclass(frozen=True, slots=True)
class Part:
    game_number: int | None = None
    side: Side | None = None

    # the answers key (app.duckdb `answers.slice`)
    @property
    def key(self) -> str:
        if self.game_number is not None:
            return f"game:{self.game_number}"
        return f"side:{self.side}" if self.side else ""

    def keeps(self, number: int, *, red: bool) -> bool:
        if self.game_number is not None:
            return number == self.game_number
        return self.side is None or red == (self.side == Side.red)

    def of(self, rows: list[TeamGame]) -> list[TeamGame]:
        return [r for r in rows if self.keeps(r.number, red=r.red)]


WHOLE = Part()
GAME_NUMBERS = range(1, 6)  # best of five
SIDE_PARTS = tuple(Part(side=s) for s in Side)
PARTS = (*(Part(game_number=k) for k in GAME_NUMBERS), *SIDE_PARTS)


# (team, opponent) -> their games in the window: one pass for every pair's head-to-head
@per_run
@cache
def pair_games(conn: Connection, window: str) -> Counter[tuple[str, str]]:
    return Counter((r.team, r.opponent) for r in team_games(conn, window))


@per_run
@cache
def team_games(conn: Connection, window: str) -> list[TeamGame]:
    where = and_(
        in_window(conn, window), games.c.winner.is_not(None), games.c.first_pick_team.is_not(None)
    )
    found = conn.execute(
        select(games).where(where).order_by(games.c.started_at, games.c.game_number, games.c.game)
    ).mappings()
    rows = list(found)
    ids = select(games.c.game).where(where)
    winners = {(r["series"], r["game_number"]): r["winner"] for r in rows}
    by_game: dict[str, list[Any]] = defaultdict(list)
    pick_query = select(draft).where(draft.c.game.in_(ids))
    for r in conn.execute(pick_query.order_by(draft.c.game, draft.c.seq)).mappings():
        by_game[r["game"]].append(r)
    names: dict[tuple[str, str], dict[str, str]] = defaultdict(dict)
    played = select(players.c.game, players.c.team, players.c.champion, players.c.name).where(
        players.c.champion.is_not(None), players.c.name.is_not(None), players.c.game.in_(ids)
    )
    for game, team, champion, name in conn.execute(played.order_by(players.c.started_at)):
        names[game, team][champion] = name
    picked: dict[str, set[str]] = defaultdict(set)  # series -> champions picked so far
    out = []
    for g in rows:
        actions = by_game.get(g["game"], [])
        before = winners.get((g["series"], g["game_number"] - 1))
        for team, other in ((g["blue"], g["red"]), (g["red"], g["blue"])):
            tg = TeamGame(
                game=g["game"],
                team=team,
                opponent=other,
                event=g["event"],
                season=g["season"],
                number=g["game_number"],
                red=team == g["red"],
                won=team == g["winner"],
                first_pick=team == g["first_pick_team"],
                after_loss=before is not None and before != team,
                after_win=before == team,
                locked=set(picked[g["series"]]),
                series=g["series"],
                player_of=names.get((g["game"], team), {}),
            )
            for r in actions:
                if r["champion"] is not None:
                    tg.taken.setdefault(r["champion"], r["seq"])
                if r["team"] == team:
                    tg.order.setdefault(r["kind"], []).append(r["champion"])
                    if r["champion"] is not None:
                        tg.own.setdefault((r["kind"], r["phase"]), set()).add(r["champion"])
                    if r["kind"] == "pick" and r["role"] and r["champion"] is not None:
                        tg.role_seq[r["role"]] = r["seq"]
                        tg.picks[r["role"]] = r["champion"]
            out.append(tg)
        picked[g["series"]] |= {r["champion"] for r in actions if r["kind"] == "pick"}
    return out


# the team's games in the window before this one: the season before for a season, the event before
# for an event (by first game); none for "all" or the first one
def previous_games(conn: Connection, team: str, window: str) -> list[TeamGame]:
    everyone = team_games(conn, ALL)
    if window.isdigit():
        return [r for r in everyone if r.team == team and r.season == int(window) - 1]
    events = list(dict.fromkeys(r.event for r in everyone if r.team == team))
    now = [i for i, e in enumerate(events) if slug(e) == window]
    if not now or now[0] == 0:
        return []
    return [r for r in everyone if r.team == team and r.event == events[now[0] - 1]]


# Maps read the omitted spot lists in SQL.
@per_run
@cache
def team_rows(conn: Connection, window: str) -> list[dict[str, Any]]:
    columns = [c for c in teams.c if c.name not in SPOTS]
    query = (
        select(*columns, *(games.c[c] for c in GAME_COLUMNS))
        .join_from(teams, games, teams.c.game == games.c.game)
        .where(in_window(conn, window), teams.c.minutes >= MIN_MINUTES)
        .order_by(teams.c.started_at, teams.c.game, teams.c.team)
    )
    return [dict(r) for r in conn.execute(query).mappings()]


@per_run
@cache
def player_rows(conn: Connection, window: str) -> list[dict[str, Any]]:
    columns = [c for c in players.c if c.name != "source"]
    red = (games.c.red == players.c.team).label("red")
    query = (
        select(*columns, *(games.c[c] for c in GAME_COLUMNS), games.c.game_number, red)
        .join_from(players, games, players.c.game == games.c.game)
        .where(in_window(conn, window))
        .order_by(players.c.started_at, players.c.game, players.c.team, players.c.player)
    )
    return [dict(r) for r in conn.execute(query).mappings()]


@per_run
@cache
def results(conn: Connection) -> list[dict[str, Any]]:
    columns = ("game", "season", "league", "blue", "red", "winner")
    query = (
        select(*(games.c[c] for c in columns))
        .where(games.c.winner.is_not(None), games.c.league.is_not(None))
        .order_by(games.c.started_at, games.c.game_number, games.c.game)
    )
    return [dict(r) for r in conn.execute(query).mappings()]


@per_run
@cache
def picks(conn: Connection) -> dict[str, dict[str, list[str]]]:
    out: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    query = select(draft.c.game, draft.c.team, draft.c.champion).where(
        draft.c.kind == "pick", draft.c.champion.is_not(None)
    )
    for game, team, champion in conn.execute(query.order_by(draft.c.game, draft.c.seq)):
        out[game][team].append(champion)
    return out


@dataclass(frozen=True, slots=True)
class Seen:
    games: list[dict[str, Any]]
    draft: list[dict[str, Any]]
    players: list[dict[str, Any]]


def seen(conn: Connection, as_of: datetime | None = None) -> Seen:
    def read(table: Table, *order: ColumnElement[Any]) -> list[dict[str, Any]]:
        cut = true() if as_of is None else table.c.started_at < as_of
        columns = [c for c in table.c if c.name != "source"]
        query = select(*columns).where(cut).order_by(*order)
        return [dict(r) for r in conn.execute(query).mappings()]

    # inside a game the players keep the roster file's order (ingest writes them so): two players
    # of a team can share a voted role, and the later one fills it
    return Seen(
        games=read(games, games.c.started_at, games.c.game_number, games.c.game),
        draft=read(draft, draft.c.game, draft.c.seq),
        players=read(players, players.c.started_at, players.c.game, players.c.position),
    )


# whether a player's first game came after their league's first event in the data (else earlier
# games are simply missing)
@per_run
@cache
def careers(conn: Connection) -> dict[str, tuple[int, bool]]:
    rows = player_rows(conn, ALL)
    opening: dict[str, str] = {}
    first: dict[str, dict[str, Any]] = {}
    games: Counter[str] = Counter()
    for r in rows:
        opening.setdefault(r["league"], r["event"])
        first.setdefault(r["player"], r)
        games[r["player"]] += 1
    return {p: (games[p], r["event"] != opening[r["league"]]) for p, r in first.items()}
