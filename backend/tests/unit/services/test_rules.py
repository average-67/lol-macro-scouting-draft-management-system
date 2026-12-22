import pytest
from pydantic import ValidationError

from lol_draft.core.draft import ORDER
from lol_draft.core.errors import ApiError
from lol_draft.schemas.rules import ActionIn, GameIn, SeriesIn
from lol_draft.services.rules import series_state

BANS_A = ["b1", "b2", "b3"]


# a complete game on the 20-step order; `first` picks first and plays blue
def full_game(
    first: str, second: str, picks_a: list[str], picks_b: list[str], winner: str
) -> GameIn:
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


def test_blank_champion_is_rejected() -> None:
    with pytest.raises(ValidationError):
        ActionIn(kind="pick", team="A", champion="")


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
    assert state.next.step == 2
    assert state.next_team == "A"


def test_locked_pick_is_refused() -> None:
    g1 = full_game("A", "B", A5, B5, "A")
    actions = [ActionIn(kind="ban", team=t, champion=None) for t in ("B", "A") * 3]
    actions.append(ActionIn(kind="pick", team="B", champion="Aatrox"))
    g2 = GameIn(blue="B", red="A", first_pick="B", actions=actions)
    with pytest.raises(ApiError) as err:
        series_state(SeriesIn(teams=("A", "B"), best_of=3, games=[g1, g2]))
    assert err.value.code == "picked_earlier"


def test_wrong_team_at_step_is_refused() -> None:
    actions = [
        ActionIn(kind="ban", team="A", champion="x"),
        ActionIn(kind="ban", team="A", champion="y"),
    ]
    g = GameIn(blue="A", red="B", first_pick="A", actions=actions)
    with pytest.raises(ApiError) as err:
        series_state(SeriesIn(teams=("A", "B"), best_of=1, games=[g]))
    assert err.value.code == "wrong_turn"


def test_series_over() -> None:
    games = [
        full_game("A", "B", [f"a{g}{i}" for i in range(5)], [f"b{g}{i}" for i in range(5)], "A")
        for g in range(3)
    ]
    with pytest.raises(ApiError) as err:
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


def test_the_previous_games_loser_holds_first_selection() -> None:
    g1 = full_game("A", "B", A5, B5, winner="A")
    state = series_state(SeriesIn(teams=("A", "B"), best_of=3, game1_holder="A", games=[g1]))
    assert state.game_number == 2
    assert state.holder == "B"


def test_side_and_pick_order_are_separate_choices() -> None:
    # B takes red side but first pick: B acts at every "A" step of the order
    g = GameIn(
        blue="A", red="B", first_pick="B", actions=[ActionIn(kind="ban", team="B", champion="Zed")]
    )
    state = series_state(SeriesIn(teams=("A", "B"), best_of=1, games=[g]))
    assert state.next_team == "A"
    wrong = GameIn(
        blue="A",
        red="B",
        first_pick="B",
        actions=[ActionIn(kind="ban", team="A", champion="Zed")],
    )
    with pytest.raises(ApiError):
        series_state(SeriesIn(teams=("A", "B"), best_of=1, games=[wrong]))
