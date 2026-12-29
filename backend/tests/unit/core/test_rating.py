from datetime import UTC, datetime, timedelta

import pytest

from lol_draft.core.draft_strength import K_CHAMPION, draft_chance, draft_strength
from lol_draft.core.rating import (
    FIT_FROM,
    READY,
    START,
    Fit,
    Ratings,
    band_of,
    walk,
)


def _game(
    i: int,
    blue: str,
    red: str,
    *,
    blue_won: bool,
    season: int = 2026,
    started_at: datetime | None = None,
    source: str = "grid",
) -> dict:
    return {
        "game": f"g{i}",
        "source": source,
        "series": f"s{i}",
        "season": season,
        "started_at": started_at or datetime(2026, 1, 1, tzinfo=UTC) + timedelta(days=i),
        "blue": blue,
        "red": red,
        "winner": blue if blue_won else red,
    }


def test_a_game_is_never_in_its_own_rating() -> None:
    won = list(walk([_game(0, "a", "b", blue_won=True)]))
    lost = list(walk([_game(0, "a", "b", blue_won=False)]))
    assert won[0].p_blue == lost[0].p_blue == 0.5
    assert won[0].blue_won != lost[0].blue_won


def test_games_with_the_same_start_time_share_pre_game_predictions() -> None:
    started_at = datetime(2026, 1, 1, tzinfo=UTC)
    games = [
        _game(0, "a", "b", blue_won=True, started_at=started_at),
        _game(1, "a", "b", blue_won=False, started_at=started_at),
        _game(2, "a", "b", blue_won=True, started_at=started_at + timedelta(seconds=1)),
    ]

    called = list(walk(games))

    assert called[0].p_blue == called[1].p_blue == 0.5
    assert called[2].p_blue != called[1].p_blue


def test_the_winner_gains_what_the_loser_gives_up() -> None:
    ratings = Ratings()
    ratings.enter(2026)
    ratings.add(_game(0, "a", "b", blue_won=True))
    assert ratings.rating["a"] - START == START - ratings.rating["b"] > 0
    assert (ratings.wins["a"], ratings.games["a"], ratings.wins["b"]) == (1, 1, 0)
    assert ratings.p_blue("a", "b") > 0.5


def test_ratings_fall_toward_the_start_when_a_season_begins() -> None:
    ratings = Ratings()
    ratings.enter(2025)
    ratings.add(_game(0, "a", "b", blue_won=True))
    before = ratings.rating["a"]
    ratings.enter(2026)
    assert START < ratings.rating["a"] < before


def test_a_team_is_ready_after_enough_games_and_the_side_edge_is_fitted_on_earlier_games() -> None:
    games = [_game(i, "a", "b", blue_won=True) for i in range(FIT_FROM + 20)]
    called = list(walk(games))
    assert [c.ready for c in called[: READY + 1]] == [False] * READY + [True]
    # blue always won: the side term is fitted from the earlier games, never the scored one
    assert called[-1].side_only > 0.95
    assert called[-1].p_blue > called[0].p_blue


def test_the_bands_cover_every_chance_once() -> None:
    assert [band_of(p) for p in (0.0, 0.29, 0.3, 0.55, 0.7, 0.99, 1.0)] == [
        "0_30",
        "0_30",
        "30_40",
        "50_60",
        "70_100",
        "70_100",
        "70_100",
    ]


def test_the_draft_term_is_zero_at_weight_zero_and_lifts_blue_with_a_positive_gap() -> None:
    assert draft_chance(0.6, 0.0, 3.0) == pytest.approx(0.6)
    assert draft_chance(0.6, 0.5, 0.0) == pytest.approx(0.6)
    assert draft_chance(0.6, 0.5, 0.4) > 0.6 > draft_chance(0.6, 0.5, -0.4)


def test_a_champions_strength_is_its_win_rate_shrunk_toward_half() -> None:
    record = {"Ahri": [10, 10], "Zed": [0, 10]}
    assert draft_strength(record, ["Ahri"]) == pytest.approx(
        (10 + K_CHAMPION / 2) / (10 + K_CHAMPION) - 0.5
    )
    assert draft_strength(record, ["Ahri"]) > 0 > draft_strength(record, ["Zed"])


def test_a_side_with_more_picks_so_far_is_not_stronger_for_it() -> None:
    assert draft_strength({}, ["Unseen", "Unknown"]) == draft_strength({}, []) == 0


def test_a_game_without_a_season_starts_no_new_season() -> None:
    plain, mixed = Ratings(), Ratings()
    for ratings, seasons in ((plain, (2026, 2026)), (mixed, (2026, 0, 2026))):
        ratings.enter(seasons[0])
        ratings.add(_game(0, "a", "b", blue_won=True))
        for season in seasons[1:]:
            ratings.enter(season)
    assert mixed.rating["a"] == plain.rating["a"] > START


def test_a_team_is_worth_its_own_record_and_that_of_its_five() -> None:
    ratings = Ratings()
    ratings.enter(2026)
    five = {"a": ["p1", "p2"], "b": ["p3", "p4"]}
    ratings.add({**_game(0, "a", "b", blue_won=True), "five": five})
    assert ratings.strength("a") > ratings.rating["a"] > START
    ratings.five["c"] = ["p1", "p2"]  # the same two in a new team
    assert ratings.strength("c") > START  # bring what they won with `a`


def test_the_scale_is_fitted_on_starter_games_only() -> None:
    def after(source: str) -> Ratings:
        ratings = Ratings()
        for i in range(FIT_FROM + 20):
            ratings.add(_game(i, "a", "b", blue_won=i % 3 > 0, source=source))
        return ratings

    ours, theirs = after("grid"), after("open_access")
    assert theirs.fit == Fit()
    assert ours.fit != Fit()
    assert ours.rating == theirs.rating
    assert ours.side_only() == theirs.side_only()
