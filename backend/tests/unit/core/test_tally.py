import pytest

from lol_draft.core.tally import EVERY_LEAGUE, HALF_LIVES, Tally


def test_a_count_halves_after_its_half_life_and_a_shut_game_is_not_an_open_one() -> None:
    tally = Tally(HALF_LIVES["own"])
    tally.add(["Ahri"], {"Zed": 1.0})
    for _ in range(int(HALF_LIVES["own"][1])):
        tally.add([], {"Ahri": 1.0})
    ahri = tally.read()["Ahri"]
    assert ahri.fast == pytest.approx(0.5)
    assert ahri.games == tally.total == 1
    assert ahri.fast_shut == pytest.approx(tally.fast_n - 0.5)  # open in the first game only
    assert "Zed" not in tally.cells  # never taken: nothing to say about it


def test_reading_twice_fades_once() -> None:
    tally = Tally(HALF_LIVES["own"])
    tally.add(["Ahri"], {})
    tally.add([], {})
    assert tally.read()["Ahri"].slow == tally.read()["Ahri"].slow < 1


def test_a_count_of_every_league_halves_by_days_however_many_games_a_day_has() -> None:
    def later(games: int) -> float:
        tally = Tally(EVERY_LEAGUE)
        tally.add(["Ahri"], {}, 100.0)
        for i in range(games):
            tally.add([], {}, 100.0 + EVERY_LEAGUE[1] * (i + 1) / games)
        return tally.read()["Ahri"].fast

    assert later(3) == pytest.approx(later(60)) == pytest.approx(0.5)
