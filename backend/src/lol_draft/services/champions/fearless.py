from collections import Counter
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Share
from lol_draft.core.numbers.order import ranked
from lol_draft.core.numbers.part import GAME_NUMBERS
from lol_draft.schemas.draft.fearless import BucketRow, Fearless, ProvenBans
from lol_draft.services.champions.pools import proven_bans
from lol_draft.services.matches.rows import TeamGame, league_rows, team_games

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

BUCKET_CHAMPIONS = 8


def _open(group: list[TeamGame], champion: str, number: int) -> Share:
    chances = [r for r in group if r.number == number and champion not in r.locked]
    return Share(count=sum(r.present(champion) for r in chances), total=len(chances))


def _proven(store: Store, rows: list[TeamGame]) -> Share:
    found = proven_bans(store)
    counted = [found[r.game, r.team] for r in rows if (r.game, r.team) in found]
    return Share(count=sum(x for x, _ in counted), total=sum(n for _, n in counted))


def build(store: Store, team: str, window: str) -> Fearless:
    rows = team_games(store, window)
    mine = [r for r in rows if r.team == team]
    others = league_rows(rows, team)
    top = Counter(c for r in mine for cs in r.own.values() for c in cs)
    return Fearless(
        proven_bans=ProvenBans(
            team=_proven(store, mine),
            league=_proven(store, others),
        ),
        champions=[
            BucketRow(
                champion=c,
                total=n,
                team=[_open(mine, c, k) for k in GAME_NUMBERS],
                league=[_open(others, c, k) for k in GAME_NUMBERS],
            )
            for c, n in ranked(top, BUCKET_CHAMPIONS)
        ],
    )
