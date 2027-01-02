from collections import Counter
from typing import TYPE_CHECKING, Any

from lol_draft.core.draft.pools import ROLES
from lol_draft.core.numbers.evidence import Share
from lol_draft.core.numbers.order import ranked
from lol_draft.core.numbers.part import WHOLE, Part
from lol_draft.core.windows import ALL
from lol_draft.schemas.enums import PoolSource, Role
from lol_draft.schemas.players import EventShare, Player, PlayersOut, PoolChampion
from lol_draft.services.champions.pools import OPEN, ban_states
from lol_draft.services.matches.rows import careers, player_rows_by
from lol_draft.services.players import player_numbers, traits
from lol_draft.services.players.levels import Levels

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

type Row = dict[str, Any]

ALSO_PLAYED_GAMES = 5
ROOKIE_GAMES = 15


type States = dict[tuple[int, str], dict[str, str]]


def _open_picked(mine: list[Row], champion: str, states: States) -> Share:
    open_ = [r for r in mine if states.get((r["game"], r["team"]), {}).get(champion) == OPEN]
    return Share(count=sum(r["champion"] == champion for r in open_), total=len(open_))


def _open_by_event(mine: list[Row], champion: str, states: States) -> list[EventShare]:
    events: dict[str, list[Row]] = {}
    for r in mine:
        events.setdefault(r["event"], []).append(r)
    shares = ((e, _open_picked(rows, champion, states)) for e, rows in events.items())
    return [EventShare(event=e, share=s) for e, s in shares if s.total]


def _player(
    mine: list[Row],
    who: tuple[str, str | None],
    team_games: int,
    career: tuple[int, bool] | None,
    states: States | None = None,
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
        champions=[
            PoolChampion(
                champion=c,
                games=Share(count=n, total=len(mine)),
                won=Share(count=wins[c], total=n),
                open_picked=_open_picked(mine, c, states) if states is not None else None,
                open_by_event=_open_by_event(mine, c, states) if states and i == 0 else [],
            )
            for i, (c, n) in enumerate(ranked(played))
        ],
        rookie=rookie,
    )


def lineup(rows: list[Row]) -> list[tuple[str, str]]:
    latest: dict[str, tuple[int, str]] = {}
    for i, r in enumerate(rows):
        if r["role"]:
            latest[r["role"]] = (i, r["player"])
    roles: dict[str, tuple[int, str]] = {}
    for role, (i, player) in sorted(latest.items(), key=lambda kv: kv[1][0]):
        roles[player] = (i, role)
    order = {role: i for i, role in enumerate(ROLES)}
    return sorted(((p, r) for p, (_, r) in roles.items()), key=lambda pr: order[pr[1]])


def current(store: Store, team: str, window: str) -> dict[str, str]:
    rows = player_rows_by(store, window, "team").get(team, [])
    return {role: p for p, role in lineup(rows)}


def newcomers(team_rows: list[Row], event: str) -> set[str]:
    start = min((r["started_at"] for r in team_rows if r["event"] == event), default=None)
    before = {r["player"] for r in team_rows if start and r["started_at"] < start}
    now = {r["player"] for r in team_rows if r["event"] == event}
    return now - before if before else set()


def _main_role(rows: list[Row], player: str) -> str | None:
    roles = Counter(r["role"] for r in rows if r["player"] == player and r["role"])
    return ranked(roles)[0][0] if roles else None


def build(store: Store, team: str, window: str, part: Part = WHOLE) -> PlayersOut:
    rows = player_rows_by(store, window, "team").get(team, [])
    sliced = [r for r in rows if part.keeps(r["game_number"], red=r["red"])]
    team_games = len({r["game"] for r in sliced})
    everything = player_rows_by(store, ALL, "team").get(team, [])
    known = careers(store)
    handle = {r["player"]: r["name"] for r in rows}
    event = rows[-1]["event"] if rows else ""
    new = newcomers(everything, event)

    states = ban_states(store)
    found = traits.table(store, window)
    levels = Levels(store, team, window)
    everyone_by_player = player_rows_by(store, ALL, "player")

    def player(p: str, role: str | None, *, lined: bool = False) -> Player:
        mine = [r for r in sliced if r["player"] == p]
        out = _player(mine, (handle[p], role), team_games, known.get(p), states)
        if lined and role:
            seen = [r for r in mine if r["detail"]]
            out = out.model_copy(
                update={
                    "traits": traits.of_player(seen, role, team, found, len(seen)),
                    "levels": levels.of(role, seen),
                    "numbers": player_numbers.numbers(store, window, team, role, mine),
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
        assists=player_numbers.assists(store, team, sliced, [p for p, _ in picks]),
        roster=player_numbers.roster(sliced),
    )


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
            "assists": [],
            "roster": [],
        }
    )
