from types import SimpleNamespace

from lol_draft.evaluate.habits.fresh import SEASONED, band, fresh_cells


def row(number: int, champion: str) -> SimpleNamespace:
    return SimpleNamespace(number=number, player_of={champion: "p"}, series=1)


def test_band_by_game_of_the_series() -> None:
    assert [band(n) for n in (1, 2, 3, 5)] == ["G1", "G2", "G3+", "G3+"]


def test_fresh_counts_start_after_twenty_games_of_the_player() -> None:
    rows = [row(1, "Zed") for _ in range(SEASONED)]
    rows += [row(1, "Zed"), row(1, "Lux"), row(3, "Ahri"), row(3, "Ahri")]
    bands, by_series, players = fresh_cells(rows)
    assert bands == {"G1": [1, 2], "G2": [0, 0], "G3+": [1, 2]}
    assert dict(by_series) == {1: [1, 2, 1, 2]}
    assert players == 1
