"""The home league and the series record of a team in the catalog."""

from types import SimpleNamespace
from typing import Any

import pytest

from lol_draft.export.catalog_rows import _series, home_league


@pytest.mark.parametrize(
    ("latest_first", "league"),
    [
        (["Worlds", "LCS", "LTA North"], "LCS"),
        (["LTA Cross-Conference", "LTA North"], "LTA North"),
        (["EMEA Masters", "NLC"], "NLC"),
        (["Worlds", "MSI"], "Worlds"),
        ([], ""),
    ],
)
def test_a_team_is_listed_under_its_latest_home_league(
    latest_first: list[str], league: str
) -> None:
    assert home_league(latest_first) == league


def test_a_series_is_won_with_more_games_won_than_lost() -> None:
    games = [("a", True), ("a", False), ("a", True), ("b", False), ("c", True), ("c", False)]
    rows: list[Any] = [SimpleNamespace(series=s, win=w) for s, w in games]
    assert _series(rows) == (1, 3)
