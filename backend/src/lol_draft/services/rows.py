# Every team feature rereads the same window during export, so each read is kept.
# shortcut: kept per (connection, window) until `clear()`; fine for one export run, revisit if the
# services ever answer live requests

from collections import Counter, defaultdict
from dataclasses import dataclass, field
from functools import cache
from typing import TYPE_CHECKING, Any

from lol_draft.core.windows import ALL
from lol_draft.dao.build_reads.units import event_window_keys, player_rows, window_games
from lol_draft.dao.run_cache import per_run

if TYPE_CHECKING:
    from datetime import datetime

    from sqlalchemy import Connection


# a cross-conference event puts two conferences in one cell: never a team's home league
def latest_home(rows: list[dict[str, Any]]) -> dict[str, Any]:
    home = [r for r in rows if "Cross-Conference" not in (r["league"] or "")]
    return (home or rows)[-1]


@dataclass
class TeamGame:
    game: str
    team: str
    opponent: str
    event: str
    season: int | None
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
    steps: list[tuple[int, str, str, str | None, str | None]] = field(
        default_factory=list
    )  # the whole draft in order: (seq, kind, team, champion, role), both teams
    day: str = ""  # the game's start date, YYYY-MM-DD
    at: datetime | None = None  # the game's start
    patch: str | None = None
    kept: dict[str, set[str]] = field(default_factory=dict, init=False, repr=False, compare=False)

    # the champions of one kind ("pick" or "ban") the team took, in any phase; read, not changed
    def named(self, kind: str) -> set[str]:
        if kind not in self.kept:
            self.kept[kind] = {c for (k, _), cs in self.own.items() if k == kind for c in cs}
        return self.kept[kind]

    def present(self, champion: str) -> bool:
        return any(champion in cs for cs in self.own.values())


# The league beside a team's figure: the games the team did not play, both sides. Its opponents'
# rows go too: a lead or a first turret of theirs is the team's own turned round.
def league_rows[T: (TeamGame, dict[str, Any])](rows: list[T], team: str) -> list[T]:
    def sides(r: T) -> tuple[str, str]:
        return (r.team, r.opponent) if isinstance(r, TeamGame) else (r["blue"], r["red"])

    return [r for r in rows if team not in sides(r)]


@per_run
@cache
def team_games(conn: Connection, window: str) -> list[TeamGame]:
    rows, actions, played = window_games(conn, window)
    winners = {(r["series"], r["game_number"]): r["winner"] for r in rows}
    by_game: dict[str, list[Any]] = defaultdict(list)
    for r in actions:
        by_game[r["game"]].append(r)
    names: dict[tuple[str, str], dict[str, str]] = defaultdict(dict)
    for game, team, champion, name in played:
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
                day=g["started_at"].date().isoformat() if g["started_at"] else "",
                at=g["started_at"],
                patch=g["patch"],
            )
            tg.steps = [(r["seq"], r["kind"], r["team"], r["champion"], r["role"]) for r in actions]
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


# the window's player rows by team and by league, in row order: a team's answers read only theirs
@per_run
@cache
def player_rows_by(conn: Connection, window: str, column: str) -> dict[str, list[dict[str, Any]]]:
    out: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in player_rows(conn, window):
        out[r[column]].append(r)
    return out


# the team's games in the window before this one: the season before for a season, the event before
# for an event (by first game); none for "all" or the first one
def previous_games(conn: Connection, team: str, window: str) -> list[TeamGame]:
    everyone = team_games(conn, ALL)
    if window.isdigit():
        return [r for r in everyone if r.team == team and r.season == int(window) - 1]
    events = list(dict.fromkeys(r.event for r in everyone if r.team == team))
    keys = event_window_keys(conn)
    now = [i for i, e in enumerate(events) if keys.get(e) == window]
    if not now or now[0] == 0:
        return []
    return [r for r in everyone if r.team == team and r.event == events[now[0] - 1]]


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
