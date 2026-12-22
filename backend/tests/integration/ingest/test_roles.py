from dataclasses import replace
from datetime import UTC, datetime, timedelta

from lol_draft.ingest.roles import game_roles, vote
from lol_draft.ingest.rows import PlayerFeed


def _p(pid: str, minions: float, neutral: float, centre: float = 0.0) -> PlayerFeed:
    return PlayerFeed(
        player=pid,
        team="t",
        champion=pid,
        net_worth=None,
        gold_15=None,
        vision_score=None,
        wards_cleared=0,
        minions_early=minions,
        neutral_early=neutral,
        centre_share=centre,
        jungle_top=None,
    )


def _still(x: float, y: float) -> list[tuple[int, float, float]]:
    return [(t, x, y) for t in range(0, 601, 5)]


def test_maymin_rule_with_duo_in_top_half() -> None:
    team = [_p("top", 40, 0, 0.0), _p("jg", 2, 45), _p("mid", 45, 0, 0.9)]
    team += [_p("adc", 50, 0, 0.0), _p("sup", 10, 0, 0.1)]
    # the bot duo starts top: the ADC still stands next to the support, the top laner does not
    positions = {
        "top": _still(6000.0, 1500.0),
        "jg": _still(4000.0, 7000.0),
        "mid": _still(7400.0, 7400.0),
        "adc": _still(1500.0, 12500.0),
        "sup": _still(1700.0, 12300.0),
    }
    assert game_roles(team, positions) == {
        "top": "top",
        "jg": "jungle",
        "mid": "mid",
        "adc": "bot",
        "sup": "support",
    }


def test_a_sixth_listed_player_without_a_champion_leaves_the_five_their_roles() -> None:
    team = [_p("top", 40, 0), _p("jg", 2, 45), _p("mid", 45, 0, 0.9)]
    team += [_p("adc", 50, 0), _p("sup", 10, 0, 0.1)]
    five = game_roles(team, {})
    assert len(five) == 5
    assert game_roles([*team, replace(_p("sub", 0, 0), champion=None)], {}) == five


def test_vote_takes_the_players_usual_role_in_the_event() -> None:
    start = datetime(2026, 1, 1, tzinfo=UTC)
    roles = ["mid", "mid", "support", "mid", "mid", "top"]
    rows = [
        {
            "player": "q" if i == 5 else "p",
            "event": "E",
            "game": f"g{i}",
            "started_at": start + timedelta(days=i),
            "game_role": role,
        }
        for i, role in enumerate(roles)
    ]
    assert vote(rows) == {("p", "E", f"g{i}"): "mid" for i in range(5)} | {("q", "E", "g5"): "top"}


def test_vote_tie_goes_to_the_latest_game() -> None:
    start = datetime(2026, 1, 1, tzinfo=UTC)
    rows = [
        {
            "player": "p",
            "event": "E",
            "game": f"g{i}",
            "started_at": start + timedelta(days=i),
            "game_role": role,
        }
        for i, role in enumerate(["top", "mid"])
    ]
    assert vote(rows) == {("p", "E", "g0"): "top", ("p", "E", "g1"): "mid"}


def test_vote_tied_games_do_not_vote_for_each_other() -> None:
    start = datetime(2026, 1, 1, tzinfo=UTC)
    rows = [
        {"player": "p", "event": "E", "game": game, "started_at": start, "game_role": role}
        for game, role in (("g1", "top"), ("g2", "mid"))
    ]

    assert vote(rows) == {("p", "E", "g1"): "top", ("p", "E", "g2"): "mid"}


def test_vote_does_not_use_later_games_to_label_an_earlier_row() -> None:
    start = datetime(2026, 1, 1, tzinfo=UTC)
    rows = [
        {
            "player": "p",
            "event": "E",
            "game": f"g{i}",
            "started_at": start + timedelta(days=i),
            "game_role": role,
        }
        for i, role in enumerate(["top", "mid", "mid"])
    ]

    assert vote(rows) == {
        ("p", "E", "g0"): "top",
        ("p", "E", "g1"): "mid",
        ("p", "E", "g2"): "mid",
    }
