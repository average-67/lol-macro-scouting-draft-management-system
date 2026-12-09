from collections import Counter
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import Rate
from lol_draft.core.order import ranked
from lol_draft.schemas.enums import PlayerTag, Role, Unit
from lol_draft.schemas.players import Player, PlayersOut, PoolChampion
from lol_draft.services.rows import ALL, WHOLE, Part, player_rows

if TYPE_CHECKING:
    from sqlalchemy import Connection

type Row = dict[str, Any]

THIN_GAMES = 10  # 11 R3: the pool curve has no break; 10 is a convention
CORE_MIN_GAMES = 5
ALSO_PLAYED_GAMES = 5
# 17-D2 E1: players in their first 15 pro games won 338/869 (38.9%), 7.2 points below their
# teams' records; a new champion made no difference once experience was held equal
ROOKIE_GAMES = 15


# the record on each champion, for the prep sheet: shown as wins/games, never as a strength alone
def _player(
    mine: list[Row],
    name: str,
    role: str | None,
    team_games: int,
    career: tuple[int, bool] | None,
) -> Player:
    played = Counter(r["champion"] for r in mine if r["champion"] is not None)
    wins = Counter(r["champion"] for r in mine if r["champion"] is not None and r["win"])
    games, seen_start = career or (None, False)
    rookie = seen_start and games is not None and games < ROOKIE_GAMES
    tags = [PlayerTag.new_to_pro] if rookie else []
    return Player(
        name=name,
        role=Role(role) if role else None,
        games=Rate(x=len(mine), n=team_games, unit=Unit.games),
        thin=len(mine) < THIN_GAMES,
        champions=[
            PoolChampion(
                champion=c,
                games=Rate(x=n, n=len(mine), unit=Unit.games),
                won=Rate(x=wins[c], n=n, unit=Unit.games),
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


# whether a player's first game came after their league's first event in the data (else earlier
# games are simply missing)
def careers(rows: list[Row]) -> dict[str, tuple[int, bool]]:
    opening: dict[str, str] = {}
    first: dict[str, Row] = {}
    games: Counter[str] = Counter()
    for r in rows:
        opening.setdefault(r["league"], r["event"])
        first.setdefault(r["player"], r)
        games[r["player"]] += 1
    return {p: (games[p], r["event"] != opening[r["league"]]) for p, r in first.items()}


# players with a game in `event` and none before it, when the team had earlier games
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


# the league played on without them, in a later event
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
    everyone = player_rows(conn, window)
    rows = [r for r in everyone if r["team"] == team and not r["placeholder"]]
    sliced = [r for r in rows if part.keeps(r["game_number"], red=r["red"])]
    team_games = len({r["game"] for r in sliced})
    everything = player_rows(conn, ALL)
    known = careers(everything)
    handle = {r["player"]: r["name"] for r in rows}  # the latest name in the window
    event = rows[-1]["event"] if rows else ""
    new = newcomers([r for r in everything if r["team"] == team and not r["placeholder"]], event)

    def player(p: str, role: str | None) -> Player:
        mine = [r for r in sliced if r["player"] == p]
        out = _player(mine, handle[p], role, team_games, known.get(p))
        if p in new:
            return out.model_copy(update={"tags": [*out.tags, PlayerTag.new_this_split]})
        return out

    picks = lineup(rows)
    players = [player(p, r) for p, r in picks]
    recent = list(dict.fromkeys(r["game"] for r in rows))[-ALSO_PLAYED_GAMES:]
    names = {p for p, _ in picks}
    others = sorted({r["player"] for r in rows if r["game"] in recent and r["player"] not in names})
    also = [player(p, _main_role(rows, p)) for p in others]
    return PlayersOut(
        players=players,
        also_played=sorted(also, key=lambda p: p.name),
        kept=kept(rows),
        event=event,
        stale=stale(everyone, rows[-1]) if rows else False,
    )
