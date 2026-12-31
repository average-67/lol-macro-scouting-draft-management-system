from datetime import UTC, datetime, timedelta

from lol_draft.evaluate.habits.proven import proven_tries


def _game(day: int, team: str, share: float) -> dict:
    return {
        "game": day,
        "series": day,
        "started_at": datetime(2026, 1, 1, tzinfo=UTC) + timedelta(days=day),
        "team": team,
        "opponent": "x",
        "event": "e",
        "side": "blue",
        "share": share,
    }


def test_a_team_that_bans_proven_champions_more_is_counted_against_the_same_opponent() -> None:
    rows = [
        _game(day, team, share)
        for day, (team, share) in enumerate([("high", 0.8), ("low", 0.2)] * 60)
    ]
    tries = list(proven_tries(rows))
    assert tries
    assert all(ours for _, ours, _, _ in tries)
    assert sum(guess for _, _, guess, _ in tries) < len(tries)
