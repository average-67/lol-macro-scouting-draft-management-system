from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.windows import ALL
from lol_draft.evaluate.base.study import NoteStudy
from lol_draft.schemas.checks.evaluation import TestBand, TestNote
from lol_draft.schemas.enums import CheckKey
from lol_draft.services.matches.rows import team_games

if TYPE_CHECKING:
    from lol_draft.dao.store import Store

SEASONED = 20


def band(number: int) -> str:
    return {1: "G1", 2: "G2"}.get(number, "G3+")


def fresh_bands(rows: list) -> tuple[dict[str, list[int]], int]:
    played: dict[str, dict[str, int]] = defaultdict(dict)
    games: dict[str, int] = defaultdict(int)
    bands: dict[str, list[int]] = {"G1": [0, 0], "G2": [0, 0], "G3+": [0, 0]}
    players = set()
    for r in rows:
        for champion, player in r.player_of.items():
            if games[player] >= SEASONED:
                cell = bands[band(r.number)]
                cell[0] += champion not in played[player]
                cell[1] += 1
                players.add(player)
            played[player][champion] = played[player].get(champion, 0) + 1
            games[player] += 1
    return bands, len(players)


class Fresh(NoteStudy):
    name = "fresh"

    def note(self, store: Store) -> TestNote:
        rows = team_games(store, ALL)
        bands, players = fresh_bands(rows)
        key = CheckKey.fresh_picks
        if not bands["G1"][1] or not bands["G3+"][1]:
            return TestNote(key=key, evidence=Evidence.untested)
        return TestNote(
            key=key,
            evidence=Evidence.history,
            hit=Share(count=bands["G3+"][0], total=bands["G3+"][1]),
            league=Share(count=bands["G1"][0], total=bands["G1"][1]),
            players=players,
            bands=[
                TestBand(band=name, rate=Share(count=x, total=n))
                for name, (x, n) in bands.items()
                if n
            ],
        )
