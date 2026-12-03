from datetime import UTC, datetime, timedelta

import polars as pl

from lol_draft.ingest.feed import PlayerFeed
from lol_draft.ingest.roles import game_roles, vote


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
        jungle_pos_95=None,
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


def test_vote_takes_the_players_usual_role_in_the_event() -> None:
    start = datetime(2026, 1, 1, tzinfo=UTC)
    rows = pl.DataFrame(
        {
            "player": ["p"] * 5 + ["q"],
            "event": ["E"] * 5 + ["E"],
            "started_at": [start + timedelta(days=i) for i in range(6)],
            "game_role": ["mid", "mid", "support", "mid", "mid", "top"],
        }
    )
    out = vote(rows)
    assert out.filter(pl.col("player") == "p")["role"].unique().to_list() == ["mid"]
    assert out.filter(pl.col("player") == "q")["role"].to_list() == ["top"]


def test_vote_tie_goes_to_the_latest_game() -> None:
    start = datetime(2026, 1, 1, tzinfo=UTC)
    rows = pl.DataFrame(
        {
            "player": ["p", "p"],
            "event": ["E", "E"],
            "started_at": [start, start + timedelta(days=1)],
            "game_role": ["top", "mid"],
        }
    )
    assert vote(rows)["role"].to_list() == ["mid", "mid"]
