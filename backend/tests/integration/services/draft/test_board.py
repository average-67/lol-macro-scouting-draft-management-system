from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

import pytest

from lol_draft.core.evidence import Share
from lol_draft.schemas.enums import Role
from lol_draft.schemas.rules import ActionIn, BoardIn, GameIn
from lol_draft.services.draft.board import build_board, fill_roles, forecast
from support.grid import FakeGrid, FakeTeam, counters_of, game

if TYPE_CHECKING:
    from pathlib import Path

    from lol_draft.dao.counters import CounterDao

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)
A, B = "alpha", "beta"
BANS: list[str | None] = ["Zed", "Yone", "Kayn", "Lux", "Zoe", "Teemo"]


@pytest.fixture(scope="module")
def counts(tmp_path_factory: pytest.TempPathFactory) -> CounterDao:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    c, d = FakeTeam.of("Kappa"), FakeTeam.of("Delta")
    grid = FakeGrid(tmp_path_factory.mktemp("board"))
    for i in range(6):
        when = START + timedelta(days=i)
        grid.add(
            "LEC - Spring 2026",
            when,
            game(a, b, A5, B5, blue_bans=BANS[:5], gold_15={"Alptop": 5000.0, "Bettop": 5500.0}),
        )
        # the league picks Rumble top a lot
        grid.add(
            "LEC - Spring 2026",
            when + timedelta(hours=4),
            game(c, d, ["Rumble", *A5[1:]], ["Rumble2", *B5[1:]]),
        )
    return counters_of(grid)


def series(actions: list[ActionIn]) -> BoardIn:
    g = GameIn(blue=A, red=B, first_pick=A, actions=actions)
    return BoardIn(teams=(A, B), best_of=3, game1_holder=A, games=[g])


def first_pick() -> ActionIn:
    return ActionIn(kind="pick", team=A, champion="Aatrox")


def bans(n: int) -> list[ActionIn]:
    return [
        ActionIn(kind="ban", team=A if i % 2 == 0 else B, champion=c)
        for i, c in enumerate(BANS[:n])
    ]


def test_board_carries_state_and_both_lineups(counts: CounterDao) -> None:
    board = build_board(counts, series([]))
    assert board.state.next_team == A
    assert set(board.lineups) == {A, B}
    assert list(board.lineups[A]) == ["top", "jungle", "mid", "bot", "support"]
    assert board.lineups[A][Role.mid] == "Alpmid"


def test_board_gives_the_acting_teams_options(counts: CounterDao) -> None:
    board = build_board(counts, series([]))
    assert board.options is not None
    assert board.options.team == A
    assert board.options.kind == "ban"
    assert board.options.role_order == []
    shown = [o.champion for o in board.options.options]
    assert "Sejuani" in shown  # Beta's jungler played it in all 6 games
    assert all(o.why for o in board.options.options)
    assert board.window is not None
    assert board.window.league_games == 12  # every fake game, all before the data cut
    assert board.window.patches == {"16.1": 12}


def test_no_ban_for_a_role_they_already_picked(counts: CounterDao) -> None:
    picks = [(A, "Aatrox"), (B, "Gnar"), (B, "Sejuani"), (A, "Vi"), (A, "Ahri"), (B, "Syndra")]
    actions = bans(6) + [ActionIn(kind="pick", team=x, champion=c) for x, c in picks]
    board = build_board(counts, series(actions))
    assert board.options is not None
    assert board.options.kind == "ban"
    assert board.options.team == B  # step 13: B bans first in phase 2
    # Beta's opponent Alpha still needs bot and support only: no top, jungle or mid targets
    roles = {o.role for o in board.options.options if o.role}
    assert roles <= {"bot", "support"}


def test_our_pick_turn_lists_options_per_open_role(counts: CounterDao) -> None:
    board = build_board(counts, series(bans(6)))
    assert board.options is not None
    assert board.options.kind == "pick"
    assert set(board.options.role_order) == {"top", "jungle", "mid", "bot", "support"}
    by_role: dict[str, list[str]] = {}
    for o in board.options.options:
        by_role.setdefault(str(o.role), []).append(o.champion)
    assert list(by_role) == board.options.role_order
    assert by_role["top"][0] == "Aatrox"  # their top laner's 6/6 games
    assert all(len(v) <= 5 for v in by_role.values())


def test_a_pick_is_marked_with_the_player_of_its_role_whose_pool_holds_it(
    counts: CounterDao,
) -> None:
    board = build_board(counts, series(bans(6)))
    assert board.options is not None
    marks = {(o.role, o.champion): o.in_pool_of for o in board.options.options}
    assert marks[(Role.top, "Aatrox")] == counts.lineup(A)["top"]
    # Rumble top is the league's pick, in no Alpha pool; Ahri is a pool champion, but of the mid
    assert marks.get((Role.top, "Rumble")) is None
    assert all(v is None or v == counts.lineup(A)[str(r)] for (r, _), v in marks.items())


def test_a_ban_is_marked_with_the_enemy_player_whose_pool_holds_it(counts: CounterDao) -> None:
    board = build_board(counts, series([]))
    assert board.options is not None
    marks = {o.champion: o.in_pool_of for o in board.options.options}
    assert marks["Sejuani"] == counts.lineup(B)["jungle"]
    assert all(v is None or v in counts.lineup(B).values() for v in marks.values())
    first = forecast(counts, A, B)
    assert {o.champion: o.in_pool_of for o in first.bans}["Sejuani"] == counts.lineup(B)["jungle"]


def test_fill_roles_puts_a_flex_pick_where_this_lineup_plays_it(counts: CounterDao) -> None:
    lineup = counts.lineup(A)
    assert fill_roles(["Ahri", "Jinx"], counts, lineup) == [("Ahri", "mid"), ("Jinx", "bot")]
    # Rumble: no Alpha player has it, so its usual role in the league
    assert fill_roles(["Rumble"], counts, lineup) == [("Rumble", "top")]


def test_seen_this_split_lists_the_league_splits_picks_and_bans(counts: CounterDao) -> None:
    seen = build_board(counts, series([])).seen_this_split
    assert {"Aatrox", "Rumble", "Zed", "Xayah"} <= set(seen)  # picks, other teams' picks, bans
    assert "Teemo" not in seen  # never picked or banned: new this split


def test_board_gives_the_lane_gold_of_lanes_with_both_laners_picked(counts: CounterDao) -> None:
    acts = [*bans(5), ActionIn(team=B, kind="ban", champion="Ezreal")]
    acts += [
        ActionIn(team=A, kind="pick", champion="Aatrox"),
        ActionIn(team=B, kind="pick", champion="Gnar"),
        ActionIn(team=B, kind="pick", champion="Sejuani"),
    ]
    board = build_board(counts, series(acts))
    assert [(m.role, m.champions) for m in board.lanes] == [("top", {A: "Aatrox", B: "Gnar"})]
    assert board.lanes[0].met.total == 6  # they met in all six games
    assert board.lanes[0].met.count == 0  # Aatrox was behind each time
    assert board.lanes[0].edge_gold < 0
    assert board.lanes[0].rank == 1


def test_preview_lists_five_bans_and_first_picks_without_gone(counts: CounterDao) -> None:
    before = forecast(counts, B, A)
    assert len(before.bans) == 5
    assert before.first_picks
    top = before.first_picks[0].champion
    after = forecast(counts, B, A, gone=frozenset({top}))
    assert top not in {o.champion for o in [*after.first_picks, *after.bans]}


def test_the_board_gives_the_win_chance_once_both_teams_are_rated(
    counts: CounterDao, tmp_path: Path
) -> None:
    assert build_board(counts, series([])).win is None  # six games each: not rated yet
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    for i in range(12):
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5))
    win = build_board(counters_of(grid), series([])).win
    assert win is not None
    assert 50 < win.red <= win.blue < 100
    assert (win.records[A].count, win.records[A].total) == (12, 12)
    # without the test's weight the draft moves nothing: rating plus side at every step
    for actions in ([], [*bans(6), first_pick()]):
        live = build_board(counters_of(grid), series(actions)).win
        assert live is not None
        assert (live.blue, live.red) == (win.blue, win.red)
        assert [x.step for x in live.steps] == list(range(1, len(actions) + 2))
        assert all((x.blue, x.red) == (win.blue, win.red) for x in live.steps)
    assert (win.draft_change.games, win.draft_change.used) == (0, False)


def test_the_boards_win_chance_moves_with_the_picks_when_the_draft_term_is_used(
    tmp_path: Path,
) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    for i in range(12):
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5))
    counts = counters_of(grid)
    counts._c.draft_term = (0.5, 5601, 0.0014)  # noqa: SLF001
    actions = [*bans(6), first_pick()]
    win = build_board(counts, series(actions)).win
    assert win is not None
    assert win.draft_change.used
    assert (win.draft_change.games, win.draft_change.gain) == (5601, 0.0014)
    before = [x.blue for x in win.steps]
    assert before[:6] == [before[0]] * 6  # bans move nothing
    assert before[-1] > before[0]  # Alpha's pick, a champion it always won with
    assert (win.steps[-1].blue, win.steps[-1].red) == (win.blue, win.red)
    assert win.steps[-1].red > win.steps[0].red


def test_the_board_lists_the_teams_picks_after_the_enemy_pick_and_the_previous_action(
    counts: CounterDao,
) -> None:
    first = ActionIn(kind="pick", team=A, champion="Aatrox")
    board = build_board(counts, series([*bans(6), first]))
    assert board.options is not None
    assert board.options.team == B
    for after in (board.options.after_pick, board.options.after_action):
        assert 0 < len(after) <= 5
        assert "Aatrox" not in [a.champion for a in after]
        gnar = next(a for a in after if a.champion == "Gnar")
        assert gnar.rate == Share(count=6, total=6)


def test_the_board_has_no_pick_list_before_an_enemy_pick_and_none_on_a_ban(
    counts: CounterDao,
) -> None:
    ban_step = build_board(counts, series([]))
    assert ban_step.options is not None
    assert (ban_step.options.after_pick, ban_step.options.after_action) == ([], [])
    board = build_board(counts, series(bans(6)))
    assert board.options is not None
    assert board.options.after_pick == []
