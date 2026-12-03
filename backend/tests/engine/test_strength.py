from datetime import UTC, datetime, timedelta
from pathlib import Path

from lol_draft.engine.strength import strength_line
from lol_draft.engine.tables import Tables
from support.grid import FakeGrid, FakeTeam, game, tables_of

P1 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
P2 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 1, 10, tzinfo=UTC)


def season(
    tmp_path: Path, a_wins: int, b_wins: int, games: int = 12, *, b_league: str = "LEC"
) -> tuple[Tables, FakeTeam, FakeTeam]:
    a, b, c = FakeTeam.of("Alpha"), FakeTeam.of("Beta"), FakeTeam.of("Gamma")
    grid = FakeGrid(tmp_path)
    for i in range(games):
        when = START + timedelta(days=i)
        grid.add(
            "LEC - Spring 2026", when, game(a, c, P1, P2, winner="blue" if i < a_wins else "red")
        )
        grid.add(
            f"{b_league} - Spring 2026",
            when + timedelta(hours=5),
            game(b, c, P1, P2, winner="blue" if i < b_wins else "red"),
        )
    return tables_of(grid), a, b


AS_OF = START + timedelta(days=60)


def test_clear_edge(tmp_path: Path) -> None:
    t, a, b = season(tmp_path, 12, 6)
    line = strength_line(t, a.tid, b.tid, AS_OF)
    assert line.word == "clear_edge"
    assert line.favourite == a.tid
    assert line.text == "Clear edge: Alpha won 12/12 games, Beta won 6/12 games this season"
    assert line.records[a.tid].label == "12/12 games"


def test_close(tmp_path: Path) -> None:
    t, a, b = season(tmp_path, 7, 6)
    assert strength_line(t, a.tid, b.tid, AS_OF).word == "close"


def test_too_few_games(tmp_path: Path) -> None:
    t, a, b = season(tmp_path, 7, 6, games=9)
    line = strength_line(t, a.tid, b.tid, AS_OF)
    assert line.word is None
    assert line.reason == "too_few_games"


def test_no_shared_league(tmp_path: Path) -> None:
    t, a, b = season(tmp_path, 12, 6, b_league="LCS")
    line = strength_line(t, a.tid, b.tid, AS_OF)
    assert line.word is None
    assert line.reason == "no_shared_league"


def test_ignores_games_after_as_of(tmp_path: Path) -> None:
    t, a, b = season(tmp_path, 12, 6)
    line = strength_line(t, a.tid, b.tid, START + timedelta(days=11))
    assert line.records[a.tid].n == 11


def test_word_held_counts_earlier_games_only(tmp_path: Path) -> None:
    t, a, b = season(tmp_path, 12, 6)
    line = strength_line(t, a.tid, b.tid, AS_OF)
    assert line.word_held is not None
    assert line.word_held.n <= t.games.height
