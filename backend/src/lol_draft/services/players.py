from collections import Counter
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import Share
from lol_draft.core.order import ranked
from lol_draft.core.part import WHOLE, Part
from lol_draft.core.windows import ALL
from lol_draft.schemas.enums import PoolSource, Role
from lol_draft.schemas.players import Player, PlayersOut, PoolChampion
from lol_draft.services import traits
from lol_draft.services.levels import Levels
from lol_draft.services.pools import OPEN, ban_states
from lol_draft.services.rows import careers, player_rows_by

if TYPE_CHECKING:
    from sqlalchemy import Connection

type Row = dict[str, Any]

ALSO_PLAYED_GAMES = 5
# players in their first 15 pro games won 338/869 (38.9%), 7.2 points below their
# teams' records; a new champion made no difference once experience was held equal
ROOKIE_GAMES = 15


# the player's games where the champion was open to the team: how often he picked it
def _open_picked(
    mine: list[Row], champion: str, states: dict[tuple[str, str], dict[str, str]]
) -> Share:
    open_ = [r for r in mine if states.get((r["game"], r["team"]), {}).get(champion) == OPEN]
    return Share(count=sum(r["champion"] == champion for r in open_), total=len(open_))


# the record on each champion, for the prep sheet: shown as wins/games, never as a strength alone
def _player(
    mine: list[Row],
    who: tuple[str, str | None],  # name, role
    team_games: int,
    career: tuple[int, bool] | None,
    states: dict[tuple[str, str], dict[str, str]] | None = None,
) -> Player:
    played = Counter(r["champion"] for r in mine)
    wins = Counter(r["champion"] for r in mine if r["win"])
    name, role = who
    games, seen_start = career or (None, False)
    rookie = seen_start and games is not None and games < ROOKIE_GAMES
    return Player(
        name=name,
        role=Role(role) if role else None,
        played=Share(count=len(mine), total=team_games),
        source=PoolSource.pro_games,
        pool_games=len(mine),
        champions=[
            PoolChampion(
                champion=c,
                games=Share(count=n, total=len(mine)),
                won=Share(count=wins[c], total=n),
                open_picked=_open_picked(mine, c, states) if states is not None else None,
            )
            for c, n in ranked(played)
        ],
        rookie=rookie,
    )


# per role the player of the team's latest game in that role (11 R1); a player latest in two roles
# keeps the role of his latest game
def lineup(rows: list[Row]) -> list[tuple[str, str]]:
    latest: dict[str, tuple[int, str]] = {}  # role -> (row index, player)
    for i, r in enumerate(rows):
        if r["role"]:
            latest[r["role"]] = (i, r["player"])
    roles: dict[str, tuple[int, str]] = {}  # player -> (row index, role)
    for role, (i, player) in sorted(latest.items(), key=lambda kv: kv[1][0]):
        roles[player] = (i, role)
    order = {role: i for i, role in enumerate(ROLES)}
    return sorted(((p, r) for p, (_, r) in roles.items()), key=lambda pr: order[pr[1]])


# role -> the player of today's lineup, as /players lists them
def current(conn: Connection, team: str, window: str) -> dict[str, str]:
    rows = player_rows_by(conn, window, "team").get(team, [])
    return {role: p for p, role in lineup([r for r in rows if not r["placeholder"]])}


def newcomers(team_rows: list[Row], event: str) -> set[str]:
    start = min((r["started_at"] for r in team_rows if r["event"] == event), default=None)
    before = {r["player"] for r in team_rows if start and r["started_at"] < start}
    now = {r["player"] for r in team_rows if r["event"] == event}
    return now - before if before else set()


def _main_role(rows: list[Row], player: str) -> str | None:
    roles = Counter(r["role"] for r in rows if r["player"] == player and r["role"])
    return ranked(roles)[0][0] if roles else None


# the lineup comes from the whole window; with a part, the pools count only its games
def build(conn: Connection, team: str, window: str, part: Part = WHOLE) -> PlayersOut:
    rows = [r for r in player_rows_by(conn, window, "team").get(team, []) if not r["placeholder"]]
    sliced = [r for r in rows if part.keeps(r["game_number"], red=r["red"])]
    team_games = len({r["game"] for r in sliced})
    everything = player_rows_by(conn, ALL, "team").get(team, [])
    known = careers(conn)
    handle = {r["player"]: r["name"] for r in rows}  # the latest name in the window
    event = rows[-1]["event"] if rows else ""
    new = newcomers([r for r in everything if not r["placeholder"]], event)

    states = ban_states(conn)
    found = traits.table(conn, window)
    levels = Levels(conn, team, window)
    everyone_by_player = player_rows_by(conn, ALL, "player")

    def player(p: str, role: str | None, *, lined: bool = False) -> Player:
        mine = [r for r in sliced if r["player"] == p]
        out = _player(mine, (handle[p], role), team_games, known.get(p), states)
        if lined and role:
            seen = [r for r in mine if r["detail"]]  # traits read in-game detail: GRID games only
            out = out.model_copy(
                update={
                    "traits": traits.of_player(seen, role, team, found, len(seen)),
                    "levels": levels.of(role, seen),
                }
            )
        if p in new:
            joined = min(r["started_at"] for r in everything if r["player"] == p)
            moved = [
                r
                for r in everyone_by_player.get(p, [])
                if r["team"] != team and r["started_at"] < joined
            ]
            elsewhere = _player(moved, (handle[p], role), 0, None)
            return out.model_copy(update={"before": elsewhere.champions}) if lined else out
        return out

    picks = lineup(rows)
    players = [player(p, r, lined=True) for p, r in picks]
    recent = list(dict.fromkeys(r["game"] for r in rows))[-ALSO_PLAYED_GAMES:]
    names = {p for p, _ in picks}
    others = sorted({r["player"] for r in rows if r["game"] in recent and r["player"] not in names})
    also = [player(p, _main_role(rows, p)) for p in others]
    return PlayersOut(
        players=players,
        also_played=sorted(also, key=lambda p: p.name),
        event=event,
    )


# a row-subset of the stored answer: the rows keep their own numbers; `event` is the team's, a cut
# cannot narrow it, so it comes back null
def cut(out: PlayersOut, player: str | None, role: Role | None, champion: str | None) -> PlayersOut:
    def keep(p: Player) -> Player | None:
        if (player and p.name != player) or (role and p.role != role):
            return None
        if champion is None:
            return p
        mine = [c for c in p.champions if c.champion == champion]
        return p.model_copy(update={"champions": mine}) if mine else None

    def rows(ps: list[Player]) -> list[Player]:
        return [q for p in ps if (q := keep(p))]

    if not (player or role or champion):
        return out
    return out.model_copy(
        update={
            "players": rows(out.players),
            "also_played": rows(out.also_played),
            "event": None,
        }
    )
