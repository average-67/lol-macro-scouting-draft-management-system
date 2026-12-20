# How often does a player pick a champion he has never played, by game of the series? Descriptive:
# a fresh pick is the first game of the player on that champion in the data, taken by a player
# with 20 or more earlier games. Game 1 is the line; game 3 and later is the arm; the bands read
# G1, G2, G3+. Nothing is tuned and nothing is forecast, so the evidence is history.

from collections import defaultdict
from typing import TYPE_CHECKING

from lol_draft.core.evidence import Evidence, Rate
from lol_draft.core.windows import ALL
from lol_draft.schemas.enums import CheckKey, Unit
from lol_draft.schemas.evaluation import TestBand, TestNote
from lol_draft.services.rows import team_games

if TYPE_CHECKING:
    from sqlalchemy import Engine

SEASONED = 20  # earlier games of the player before a pick can be fresh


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


def fresh_test(build: Engine) -> TestNote:
    with build.connect() as conn:
        rows = team_games(conn, ALL)
    bands, players = fresh_bands(rows)
    key = CheckKey.fresh_picks
    if not bands["G1"][1] or not bands["G3+"][1]:
        return TestNote(key=key, evidence=Evidence.untested)
    return TestNote(
        key=key,
        evidence=Evidence.history,
        hit=Rate(x=bands["G3+"][0], n=bands["G3+"][1], unit=Unit.picks),
        league=Rate(x=bands["G1"][0], n=bands["G1"][1], unit=Unit.picks),
        players=players,
        bands=[
            TestBand(band=name, rate=Rate(x=x, n=n, unit=Unit.picks))
            for name, (x, n) in bands.items()
            if n
        ],
    )
