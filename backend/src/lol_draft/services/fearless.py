from collections import Counter
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence, Rate
from lol_draft.core.order import ranked
from lol_draft.core.part import GAME_NUMBERS
from lol_draft.core.rules import SERVED
from lol_draft.schemas.enums import CheckKey, Unit
from lol_draft.schemas.fearless import BucketRow, FearlessOut, ProvenBans
from lol_draft.services.pools import proven_bans
from lol_draft.services.rows import TeamGame, league_rows, team_games

if TYPE_CHECKING:
    from sqlalchemy import Connection

BUCKET_CHAMPIONS = 8


def _open(group: list[TeamGame], champion: str, number: int) -> Rate:
    chances = [r for r in group if r.number == number and champion not in r.locked]
    return Rate(
        x=sum(r.present(champion) for r in chances), n=len(chances), unit=Unit.chances
    ).with_game_samples(len(chances))


def _proven(conn: Connection, rows: list[TeamGame]) -> Rate:
    found = proven_bans(conn)
    counted = [found[r.game, r.team] for r in rows if (r.game, r.team) in found]
    return Rate(x=sum(x for x, _ in counted), n=sum(n for _, n in counted), unit=Unit.bans)


def build(conn: Connection, team: str, window: str) -> FearlessOut:
    rows = team_games(conn, window)
    mine = [r for r in rows if r.team == team]
    others = league_rows(rows, team)
    top = Counter(c for r in mine for cs in r.own.values() for c in cs)
    return FearlessOut(
        proven_bans=ProvenBans(
            evidence=SERVED[CheckKey.proven_bans],
            test=CheckKey.proven_bans,
            team=_proven(conn, mine),
            league=_proven(conn, others),
        ),
        champions=[
            BucketRow(
                evidence=Evidence.history,
                champion=c,
                total=n,
                team=[_open(mine, c, k) for k in GAME_NUMBERS],
                league=[_open(others, c, k) for k in GAME_NUMBERS],
            )
            for c, n in ranked(top, BUCKET_CHAMPIONS)
        ],
    )
