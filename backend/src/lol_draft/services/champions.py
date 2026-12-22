from collections import Counter, defaultdict
from statistics import fmean
from typing import TYPE_CHECKING, Any

from lol_draft.core.evidence import Share
from lol_draft.core.order import ranked
from lol_draft.core.part import GAME_NUMBERS
from lol_draft.core.stats import MIN_MEAN
from lol_draft.schemas.champions import ChampionPlayer, ChampionsOut, TeamChampion
from lol_draft.schemas.enums import Role
from lol_draft.services.builds import build_rows
from lol_draft.services.draft_habits import counted, first_pick
from lol_draft.services.items import first_item_clock, first_of, item_counts
from lol_draft.services.rows import TeamGame, team_games

if TYPE_CHECKING:
    from sqlalchemy import Connection

type Row = dict[str, Any]
type Slot = tuple[str, str | None]  # champion, role

ITEMS = 6
PARTNERS = 3


def _slots(mine: list[TeamGame]) -> dict[Slot, list[TeamGame]]:
    out: dict[Slot, list[TeamGame]] = defaultdict(list)
    for r in mine:
        for _, kind, team, champion, role in r.steps:
            if kind == "pick" and team == r.team and champion is not None:
                out[champion, role].append(r)
    return out


def _ultimates(built: list[Row]) -> float | None:
    used = [r["ultimates"] for r in built if r["ultimates"] is not None]
    return round(fmean(used), 1) if len(used) >= MIN_MEAN else None


def _champion(
    slot: Slot, games: list[TeamGame], numbers: Counter[int], built: list[Row], team_games_n: int
) -> TeamChampion:
    champion, role = slot
    n = len(games)
    mine = Counter(r.number for r in games)
    players = Counter(p for r in games if (p := r.player_of.get(champion)))
    return TeamChampion(
        champion=champion,
        role=Role(role) if role else None,
        picked=Share(count=n, total=team_games_n),
        won=Share(count=sum(r.won for r in games), total=n),
        blue=Share(count=sum(not r.red for r in games), total=n),
        first_pick=Share(count=sum(champion in first_pick(r) for r in games), total=n),
        by_game_number=[Share(count=mine[k], total=numbers[k]) for k in GAME_NUMBERS],
        players=[ChampionPlayer(name=p, rate=Share(count=c, total=n)) for p, c in ranked(players)],
        played_with=counted(games, lambda r: r.named("pick") - {champion}, PARTNERS),
        detail_games=len(built),
        first_item_clock=first_item_clock(built),
        first_items=first_of(built, "items"),
        items=item_counts((i for r in built for i in r["items"]), len(built), ITEMS),
        ultimates_per_game=_ultimates(built),
    )


def build(conn: Connection, team: str, window: str) -> ChampionsOut | None:
    mine = [r for r in team_games(conn, window) if r.team == team]
    if not mine:
        return None
    built = {
        (r["game"], r["champion"]): r
        for r in build_rows(conn, window).values()
        if r["team"] == team
    }
    numbers = Counter(r.number for r in mine)
    slots = sorted(_slots(mine).items(), key=lambda kv: (-len(kv[1]), kv[0][0], kv[0][1] or ""))
    return ChampionsOut(
        champions=[
            _champion(
                slot,
                games,
                numbers,
                [b for r in games if (b := built.get((r.game, slot[0])))],
                len(mine),
            )
            for slot, games in slots
        ]
    )


def cut(
    out: ChampionsOut, player: str | None, role: Role | None, champion: str | None
) -> ChampionsOut:
    kept = [
        c
        for c in out.champions
        if (not player or player in {p.name for p in c.players})
        and (not role or c.role == role)
        and (not champion or c.champion == champion)
    ]
    return out.model_copy(update={"champions": kept})
