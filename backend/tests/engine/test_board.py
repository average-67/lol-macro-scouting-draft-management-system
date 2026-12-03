from datetime import UTC, datetime, timedelta

import pytest

from lol_draft.engine.board import BORDA_DEPTH, borda, build_board
from lol_draft.engine.rules import ActionIn, GameIn, SeriesIn
from lol_draft.engine.tables import Tables
from support.grid import FakeGrid, FakeTeam, game, tables_of

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)
AS_OF = START + timedelta(days=60)


@pytest.fixture(scope="module")
def world(tmp_path_factory: pytest.TempPathFactory) -> tuple[Tables, FakeTeam, FakeTeam]:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    c, d = FakeTeam.of("Kappa"), FakeTeam.of("Delta")
    grid = FakeGrid(tmp_path_factory.mktemp("board"))
    for i in range(6):
        when = START + timedelta(days=i)
        grid.add(
            "LEC - Spring 2026",
            when,
            game(a, b, A5, B5, blue_bans=["Zed", "Yone", "Kayn", "Lux", "Zoe"]),
        )
        # the league picks Rumble top a lot
        grid.add(
            "LEC - Spring 2026",
            when + timedelta(hours=4),
            game(c, d, ["Rumble", *A5[1:]], ["Rumble2", *B5[1:]]),
        )
    return tables_of(grid), a, b


def series(a: FakeTeam, b: FakeTeam, actions: list[ActionIn]) -> SeriesIn:
    g = GameIn(blue=a.tid, red=b.tid, first_pick=a.tid, actions=actions)
    return SeriesIn(teams=(a.tid, b.tid), best_of=3, game1_holder=a.tid, games=[g])


def test_borda_scores_and_ties() -> None:
    weighted = ["X", "Y"]
    likely = ["Y", "Z"]
    order = borda(weighted, likely)
    # X: 1 + 12 = 13, Y: 2 + 1 = 3, Z: 12 + 2 = 14
    assert order == ["Y", "X", "Z"]
    assert BORDA_DEPTH == 12
    assert borda(["P"], ["Q"]) == ["P", "Q"]  # 1+12 against 12+1: the tie goes to the weighted list


def test_options_never_hold_drafted_champions(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, a, b = world
    acts = [
        ActionIn(kind="ban", team=x, champion=c)
        for x, c in zip(
            [a.tid, b.tid] * 3, ["Aatrox", "Gnar", "Rumble", "Vi", "Zed", "Ahri"], strict=True
        )
    ]
    board = build_board(t, series(a, b, acts), AS_OF)
    names = [o.champion for o in board.options]
    assert names
    assert not {"Aatrox", "Gnar", "Rumble", "Vi", "Zed", "Ahri"} & set(names)
    assert board.state.next is not None
    assert board.state.next.kind == "pick"


def test_first_ban_options_carry_tags_and_reasons(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, a, b = world
    board = build_board(t, series(a, b, []), AS_OF)
    assert len(board.options) == 6
    top = board.options[0]
    assert {"likely", "meta"} <= set(top.tags)
    assert len(top.reasons) == len(top.tags)
    assert top.presence is not None
    assert top.presence.label == "12/12 games"


def test_likely_lists_per_open_role(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, a, b = world
    board = build_board(t, series(a, b, []), AS_OF)
    top = board.likely[f"{a.tid}:top"]
    assert top[0].champion == "Aatrox"
    assert top[0].label.endswith("games on patches 16.1, all leagues")
    assert top[0].label.startswith("6/12")


def test_cold_start_flag(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, a, b = world
    assert build_board(t, series(a, b, []), START + timedelta(days=3)).cold_start
    assert not build_board(t, series(a, b, []), AS_OF).cold_start


def test_empty_history_gives_empty_board(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, a, b = world
    board = build_board(t, series(a, b, []), START)
    assert board.options == []
    assert board.window.games == 0
