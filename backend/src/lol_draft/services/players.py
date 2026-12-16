from collections import Counter
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import THIN, Evidence, Rate
from lol_draft.core.order import ranked
from lol_draft.core.part import WHOLE, Part
from lol_draft.core.windows import ALL
from lol_draft.schemas.enums import PlayerTag, Role, Unit
from lol_draft.schemas.players import Player, PlayersOut, PoolChampion
from lol_draft.services import traits
from lol_draft.services.rows import careers, player_rows_by, pools_of

if TYPE_CHECKING:
    from sqlalchemy import Connection

type Row = dict[str, Any]

CORE_MIN_GAMES = 5
ALSO_PLAYED_GAMES = 5
# 17-D2 E1: players in their first 15 pro games won 338/869 (38.9%), 7.2 points below their
# teams' records; a new champion made no difference once experience was held equal
ROOKIE_GAMES = 15


# the record on each champion, for the prep sheet: shown as wins/games, never as a strength alone
def _player(
    mine: list[Row],
    who: tuple[str, str | None],  # name, role
    team_games: int,
    career: tuple[int, bool] | None,
    pool: set[str],
) -> Player:
    played = Counter(r["champion"] for r in mine if r["champion"] is not None)
    wins = Counter(r["champion"] for r in mine if r["champion"] is not None and r["win"])
    name, role = who
    games, seen_start = career or (None, False)
    rookie = seen_start and games is not None and games < ROOKIE_GAMES
    tags = [PlayerTag.new_to_pro] if rookie else []
    return Player(
        name=name,
        role=Role(role) if role else None,
        played=Rate(x=len(mine), n=team_games, unit=Unit.games),
        evidence=Evidence.history,
        thin=len(mine) < THIN,
        champions=[
            PoolChampion(
                champion=c,
                games=Rate(x=n, n=len(mine), unit=Unit.games),
                won=Rate(x=wins[c], n=n, unit=Unit.games),
                pool=c in pool,
            )
            for c, n in ranked(played)
        ],
        career=games,
        rookie=rookie,
        tags=tags,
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


def newcomers(team_rows: list[Row], event: str) -> set[str]:
    start = min((r["started_at"] for r in team_rows if r["event"] == event), default=None)
    before = {r["player"] for r in team_rows if start and r["started_at"] < start}
    now = {r["player"] for r in team_rows if r["event"] == event}
    return now - before if before else set()


def _core(rows: list[Row]) -> set[str]:
    return {p for p, _ in ranked(Counter(r["player"] for r in rows), CORE_MIN_GAMES)}


# 14-continuity: the previous event's core five against the latest event's
def kept(rows: list[Row]) -> int | None:
    last: dict[str, int] = {}  # event -> latest row index
    games: dict[str, set[str]] = {}
    for i, r in enumerate(rows):
        last[r["event"]] = i
        games.setdefault(r["event"], set()).add(r["game"])
    events = sorted(last, key=last.__getitem__)
    earlier = [e for e in events[:-1] if len(games[e]) >= CORE_MIN_GAMES]
    if not earlier:
        return None
    now = _core([r for r in rows if r["event"] == events[-1]])
    before = _core([r for r in rows if r["event"] == earlier[-1]])
    return len(now & before)


def stale(window: list[Row], last: Row) -> bool:
    return any(
        r["league"] == last["league"]
        and r["started_at"] > last["started_at"]
        and r["event"] != last["event"]
        for r in window
    )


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
    pools = pools_of(conn)
    handle = {r["player"]: r["name"] for r in rows}  # the latest name in the window
    event = rows[-1]["event"] if rows else ""
    new = newcomers([r for r in everything if not r["placeholder"]], event)

    found = traits.table(conn, window)
    everyone_by_player = player_rows_by(conn, ALL, "player")

    def player(p: str, role: str | None, *, lined: bool = False) -> Player:
        mine = [r for r in sliced if r["player"] == p]
        out = _player(mine, (handle[p], role), team_games, known.get(p), pools.get(p, set()))
        if lined and role:
            out = out.model_copy(
                update={"traits": traits.of_player(mine, role, team, found, len(mine))}
            )
        if p in new:
            moved = [r for r in everyone_by_player.get(p, []) if r["team"] != team]
            elsewhere = _player(moved, (handle[p], role), 0, None, pools.get(p, set()))
            update = {"tags": [*out.tags, PlayerTag.new_this_split]}
            if lined:
                update["before"] = elsewhere.champions
            return out.model_copy(update=update)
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
        kept=kept(rows),
        event=event,
        stale=stale(player_rows_by(conn, window, "league")[rows[-1]["league"]], rows[-1])
        if rows
        else False,
    )


# a row-subset of the stored answer: the rows keep their own numbers; `kept`, `event` and `stale`
# are the team's, a cut cannot narrow them, so they come back null
def cut(out: PlayersOut, player: str | None, role: Role | None, champion: str | None) -> PlayersOut:
    def keep(p: Player) -> Player | None:
        if (player and p.name != player) or (role and p.role != role):
            return None
        if champion is None:
            return p
        kept = [c for c in p.champions if c.champion == champion]
        return p.model_copy(update={"champions": kept}) if kept else None

    def rows(ps: list[Player]) -> list[Player]:
        return [q for p in ps if (q := keep(p))]

    if not (player or role or champion):
        return out
    return out.model_copy(
        update={
            "players": rows(out.players),
            "also_played": rows(out.also_played),
            "kept": None,
            "event": None,
            "stale": None,
        }
    )
