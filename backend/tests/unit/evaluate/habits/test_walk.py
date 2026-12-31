from itertools import chain

from lol_draft.core.numbers.evidence import Evidence
from lol_draft.evaluate.habits.walk import (
    ALL_GAMES,
    Claim,
    first_tries,
    lane_tries,
    scored,
    walk,
)
from lol_draft.schemas.enums import CheckKey

ROUNDS = 120


def _rows(share: dict[str, float], *, wins: str = "a") -> list[dict]:
    return [
        {
            "team": team,
            "game": i,
            "series": i,
            "started_at": i,
            "league": "L",
            "side": "blue",
            "win": team in wins,
            "dragon_share": value,
        }
        for i in range(ROUNDS)
        for team, value in share.items()
    ]


def test_a_team_that_stays_above_the_league_beats_what_all_teams_do() -> None:
    share = {"a": 0.9, "b": 0.2, "c": 0.2, "d": 0.2}
    note, p = scored(
        CheckKey.macro_dragon_share,
        walk(_rows(share, wins="a"), ALL_GAMES[CheckKey.macro_dragon_share]),
    )
    assert note.evidence == Evidence.repeats
    assert note.hit is not None
    assert note.league is not None
    assert note.hit.count > note.league.count
    assert p < 0.05


def test_a_game_of_the_same_start_is_no_history() -> None:
    rows = [r | {"started_at": 0} for r in _rows({"a": 0.9, "b": 0.1})]
    assert list(walk(rows, Claim(lambda r: r["dragon_share"]))) == []


def test_too_few_tries_are_untested() -> None:
    note, p = scored(CheckKey.turret_share, iter([(1, True, False, False)]))
    assert (note.evidence, p) == (Evidence.untested, 1.0)


def test_first_objectives_and_the_first_turret_lane_are_read_from_earlier_games() -> None:
    rows = [
        r
        | {
            "first_tower": r["team"] == "a",
            "first_herald": False,
            "first_dragon": False,
            "first_grubs": False,
            "towers": ["top1:300" if r["team"] == "a" else "bot1:300"],
        }
        for r in _rows({"a": 0.5, "b": 0.5})
    ]
    took = list(first_tries(rows))
    assert took
    assert all(t[1] for t in took)
    assert all(t[1] for t in chain(lane_tries(rows)))
