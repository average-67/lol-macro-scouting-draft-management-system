from typing import TYPE_CHECKING

import pytest

from lol_draft.schemas.enums import Lane, NumberKey, WonWhen
from lol_draft.services.game import economy, objectives
from lol_draft.services.players import players
from support.world import A5, B5, Side, World

if TYPE_CHECKING:
    from lol_draft.dao.store import Store
    from lol_draft.schemas.common import Compared
    from support.world import Open

SOUL = [("dragon", 400 + 300 * i, None, "ocean") for i in range(4)]
ELDER = [("dragon", 2100, None, "elder")]


def _tactics(game: int, team: str, *, invaded: bool) -> dict[str, object]:
    late = {"late_moments": 10, "late_together": 7}
    return {"game": game, "team": team, "invaded": invaded, "lane_swap": None} | late


@pytest.fixture(scope="module")
def macro(store: Open) -> Store:
    db = World()
    blood = {"first_blood": True, "first_blood_at": 200}
    for lead, minutes, winner in ((900.0, 24.0, "blue"), (-900.0, 40.0, "red")):
        db.game(
            Side("c9", A5, gold_15=5000 + lead / 5, takes=[*SOUL, ("scuttle", 215)], extra=blood),
            Side("tl", B5, takes=[*SOUL[:3], *ELDER, ("scuttle", 215), ("scuttle", 900)]),
            minutes=minutes,
            winner=winner,
        )
    db.game(Side("tl", B5), Side("fly", A5))
    db.tactics = [_tactics(1, "c9", invaded=True), _tactics(2, "c9", invaded=False)]
    db.barons = [{"game": 1, "team": "c9", "barons": 2, "buildings": 5, "gold": 6000}]
    jungler, top = "c9-jungle", "c9-top"
    db.kills = [
        {"game": 1, "team": "c9", "victim": "tl-top", "x": 0.1, "y": 0.1, "t": t}
        | {"killer": killer, "assisters": helpers, "lane": lane}
        for t, killer, helpers, lane in (
            (300, jungler, [], "top"),
            (400, top, [jungler], "top"),
            (500, jungler, [top], "bot"),
            (510, jungler, [], None),
            (520, top, [], "top"),
            (900, jungler, [], "mid"),
        )
    ]
    db.assist_pairs = [
        {"game": 1, "team": "c9", "killer": top, "assister": jungler, "kills": 1},
        {"game": 1, "team": "c9", "killer": jungler, "assister": top, "kills": 2},
    ]
    return store(db)


def _team(found: Compared) -> tuple[int, int]:
    return found.team.count, found.team.total


def test_objectives_tell_what_follows_them(macro: Store) -> None:
    out = objectives.build(macro, "c9", "all")
    assert out is not None
    assert _team(out.first_blood.took) == (2, 2)
    assert (out.first_blood.won.count, out.first_blood.won.total) == (1, 2)
    assert out.first_blood.clock_s == 200
    assert _team(out.dragon_soul.reached) == (2, 2)
    assert (out.dragon_soul.won.count, out.dragon_soul.won.total) == (1, 2)
    assert _team(out.barons.games) == (1, 2)
    assert (out.barons.buildings_per_baron, out.barons.gold_per_baron) == (2.5, 3000.0)
    assert _team(out.late_grouping) == (14, 20)


def test_an_elder_dragon_is_no_part_of_a_soul(macro: Store) -> None:
    out = objectives.build(macro, "tl", "all")
    assert out is not None
    assert _team(out.dragon_soul.reached) == (0, 3)


def test_the_early_jungle_counts_before_14_minutes(macro: Store) -> None:
    out = objectives.build(macro, "c9", "all")
    assert out is not None
    early = out.early_jungle
    assert _team(early.invaded) == (1, 2)
    assert _team(early.lane_swapped) == (0, 0)
    assert _team(early.scuttles) == (2, 4)
    assert {k.lane: _team(k.kills) for k in early.jungler_kills} == {
        Lane.top: (2, 4),
        Lane.mid: (0, 4),
        Lane.bot: (1, 4),
        None: (1, 4),
    }


def test_wins_are_split_by_lead_and_by_length(macro: Store) -> None:
    out = economy.build(macro, "c9", "all")
    assert out is not None
    assert {w.when: (w.won.count, w.won.total) for w in out.won_when} == {
        WonWhen.ahead_15: (1, 1),
        WonWhen.behind_15: (0, 1),
        WonWhen.under_25: (1, 1),
        WonWhen.from_25_to_35: (0, 0),
        WonWhen.over_35: (0, 1),
    }


def test_players_show_plain_numbers_and_who_helps_whom(macro: Store) -> None:
    out = players.build(macro, "c9", "all")
    top = next(p for p in out.players if p.role == "top")
    found = {n.number: (n.value, n.league, n.games) for n in top.numbers}
    assert found[NumberKey.kill_share] == (0.6, 0.6, 2)
    assert found[NumberKey.gold_per_min] == (400.0, 400.0, 2)
    pairs = {(p.killer, p.assister): (p.kills.count, p.kills.total) for p in out.assists}
    helped = {pair: share for pair, share in pairs.items() if share[0]}
    assert helped == {("c9top", "c9jungle"): (1, 4), ("c9jungle", "c9top"): (2, 4)}
    assert pairs["c9top", "c9mid"] == (0, 4)


def test_the_roster_names_everyone_with_their_days(store: Open) -> None:
    db = World()
    for i in range(3):
        top = {"top": {"player": "old", "name": "Old"}} if i == 0 else {}
        db.game(Side("c9", A5, stats=top), Side("tl", B5))
    tops = [s for s in players.build(store(db), "c9", "all").roster if s.role == "top"]
    assert [(s.name, s.games.count, s.games.total) for s in tops] == [
        ("c9top", 2, 3),
        ("Old", 1, 3),
    ]
