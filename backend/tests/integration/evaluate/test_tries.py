from datetime import timedelta
from typing import TYPE_CHECKING

from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.evaluate.base.tries import Tries
from lol_draft.evaluate.draft.aimed import Aimed
from lol_draft.evaluate.forecast.meetings import Meetings
from lol_draft.evaluate.players.pools import score_pools
from lol_draft.schemas.enums import CheckKey
from support.world import A5, B5, START, Side, World

if TYPE_CHECKING:
    from support.world import Open

C5 = ["Ornn", "Maokai", "Orianna", "Ashe", "Braum"]
D5 = ["Rumble", "Xin Zhao", "Azir", "Varus", "Alistar"]
LEAGUE_BANS = ["Yone", "Zed", "Akali"]
OWN_BANS = ["Lucian", "Draven", "Kalista"]


def test_tries_score_every_season() -> None:
    tries = Tries()
    for series in range(6):
        tries.add(2025, series, ours=False, guess=True)
        tries.add(2026, series, ours=True, guess=False)
    tries.add(None, 99, ours=False, guess=True)
    note = tries.note(CheckKey.player_pools)
    assert (note.hit, note.league) == (Share(count=6, total=12), Share(count=6, total=12))
    assert note.evidence == Evidence.history


def test_no_tries_are_untested() -> None:
    assert Tries().note(CheckKey.player_pools).evidence == Evidence.untested


def test_bans_aimed_at_one_opponent_are_compared_with_the_usual_bans(store: Open) -> None:
    db = World()
    for day in range(4):
        when = START + timedelta(days=2 * day)
        db.game(Side("a", A5, OWN_BANS), Side("b", B5, LEAGUE_BANS), when=when)
        db.game(Side("a", A5, LEAGUE_BANS), Side("c", C5, OWN_BANS), when=when + timedelta(1))
    note = Aimed().note(store(db))
    assert note.hit is not None
    assert note.league is not None
    assert note.hit.total == note.league.total
    assert note.hit.count == note.hit.total > note.league.count


def test_a_pool_is_compared_with_as_many_of_the_most_played() -> None:
    champions = ["Ahri"] * 100 + ["Azir"] * 100
    rows = [
        {"started_at": i, "player": "p", "champion": c, "season": 2026, "series": i}
        for i, c in enumerate(champions)
    ]
    note = score_pools(rows).note(CheckKey.player_pools)
    assert note.hit is not None
    assert note.league is not None
    assert note.hit.total == note.league.total == 200 - 8
    assert note.league.count == 190


def test_meetings_follow_the_order_of_play_and_not_of_the_series_ids(store: Open) -> None:
    db = World()
    db.game(Side("a", A5), Side("b", B5), when=START + timedelta(days=9), winner="red")
    db.game(Side("a", A5), Side("b", B5), when=START)
    db.game(Side("a", A5), Side("b", B5), when=START + timedelta(days=1))
    note = Meetings().note(store(db))
    assert (note.hit, note.league) == (Share(count=1, total=2), Share(count=1, total=2))
