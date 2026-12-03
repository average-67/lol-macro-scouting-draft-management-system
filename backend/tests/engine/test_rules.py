from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from lol_draft.engine.rules import (
    ActionIn,
    GameIn,
    RuleError,
    SeriesIn,
    series_state,
    suggest_game1_holder,
)
from lol_draft.order import ORDER
from support.grid import FakeGrid, FakeTeam, game, tables_of

BANS_A = ["b1", "b2", "b3"]


def full_game(
    first: str, second: str, picks_a: list[str], picks_b: list[str], winner: str
) -> GameIn:
    """A complete game on the 20-step order; `first` picks first and plays blue."""
    a, b = iter(picks_a), iter(picks_b)
    ban_a, ban_b = iter([f"xa{i}" for i in range(5)]), iter([f"xb{i}" for i in range(5)])

    actions = []
    for step in ORDER:
        team = first if step.slot == "A" else second
        source = (
            (a if step.slot == "A" else b)
            if step.kind == "pick"
            else (ban_a if step.slot == "A" else ban_b)
        )
        actions.append(ActionIn(kind=step.kind, team=team, champion=next(source)))
    return GameIn(blue=first, red=second, first_pick=first, actions=actions, winner=winner)


A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def test_picked_champion_locked_for_both_teams_in_next_game() -> None:
    s = SeriesIn(
        teams=("A", "B"), best_of=3, game1_holder="A", games=[full_game("A", "B", A5, B5, "A")]
    )
    state = series_state(s)
    assert set(A5) | set(B5) <= set(state.locked)
    assert "xa0" not in state.locked
    assert state.holder == "B"
    assert state.game_number == 2


def test_banned_champion_open_next_game() -> None:
    g1 = full_game("A", "B", A5, B5, "A")
    g2 = GameIn(
        blue="B", red="A", first_pick="B", actions=[ActionIn(kind="ban", team="B", champion="xa0")]
    )
    state = series_state(SeriesIn(teams=("A", "B"), best_of=3, games=[g1, g2]))
    assert state.banned_now == ["xa0"]
    assert state.next is not None
    assert state.next.seq == 2
    assert state.next_team == "A"


def test_locked_pick_is_refused() -> None:
    g1 = full_game("A", "B", A5, B5, "A")
    actions = [ActionIn(kind="ban", team=t, champion=None) for t in ("B", "A") * 3]
    actions.append(ActionIn(kind="pick", team="B", champion="Aatrox"))
    g2 = GameIn(blue="B", red="A", first_pick="B", actions=actions)
    with pytest.raises(RuleError) as err:
        series_state(SeriesIn(teams=("A", "B"), best_of=3, games=[g1, g2]))
    assert err.value.code == "locked"


def test_wrong_team_at_step_is_refused() -> None:
    actions = [
        ActionIn(kind="ban", team="A", champion="x"),
        ActionIn(kind="ban", team="A", champion="y"),
    ]
    g = GameIn(blue="A", red="B", first_pick="A", actions=actions)
    with pytest.raises(RuleError) as err:
        series_state(SeriesIn(teams=("A", "B"), best_of=1, games=[g]))
    assert err.value.code == "out_of_turn"


def test_series_over() -> None:
    games = [
        full_game("A", "B", [f"a{g}{i}" for i in range(5)], [f"b{g}{i}" for i in range(5)], "A")
        for g in range(3)
    ]
    with pytest.raises(RuleError) as err:
        series_state(SeriesIn(teams=("A", "B"), best_of=3, games=games))
    assert err.value.code == "series_over"


def test_missed_ban_is_accepted() -> None:
    g = GameIn(
        blue="A", red="B", first_pick="A", actions=[ActionIn(kind="ban", team="A", champion=None)]
    )
    state = series_state(SeriesIn(teams=("A", "B"), best_of=1, games=[g]))
    assert state.banned_now == []


def test_game1_holder_is_input() -> None:
    state = series_state(SeriesIn(teams=("A", "B"), best_of=3, game1_holder="B", games=[]))
    assert state.holder == "B"
    assert state.game_number == 1


def test_suggest_holder_for_playoffs(tmp_path: Path) -> None:
    a, b, c = FakeTeam.of("Alpha"), FakeTeam.of("Beta"), FakeTeam.of("Gamma")
    grid = FakeGrid(tmp_path)
    start = datetime(2026, 3, 1, tzinfo=UTC)
    for i in range(3):
        grid.add("LEC - Spring 2026", start + timedelta(days=i), game(a, c, A5, B5))
        grid.add(
            "LEC - Spring 2026",
            start + timedelta(days=i, hours=3),
            game(b, c, A5, B5, winner="red"),
        )
    t = tables_of(grid)
    as_of = start + timedelta(days=30)
    assert suggest_game1_holder(t, (b.tid, a.tid), "LEC - Spring 2026", "Playoffs", as_of) == a.tid
    assert (
        suggest_game1_holder(t, (b.tid, a.tid), "LEC - Spring 2026", "Regular Season", as_of)
        is None
    )
