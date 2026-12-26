from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

import pytest

from lol_draft.core.draft import ORDER
from lol_draft.core.samples import x_of_n
from lol_draft.schemas.rules import ActionIn, GameIn, LedgerIn
from lol_draft.services.draft import ledger as ledger_service
from lol_draft.services.draft.lanes import lane_answers
from lol_draft.services.draft.ledger import build_ledger, cover
from lol_draft.services.draft.plan import pressure
from support.grid import FakeGrid, FakeTeam, counters_of, game

if TYPE_CHECKING:
    from lol_draft.dao.counters import CounterDao
    from lol_draft.schemas.rules import BestOf

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)
A, B = "alpha", "beta"


@pytest.fixture(scope="module")
def counts(tmp_path_factory: pytest.TempPathFactory) -> CounterDao:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path_factory.mktemp("ledger"))
    # last season: Alpha's mid on Azir three times, not comfort this season
    for i in range(3):
        when = START - timedelta(days=200 - i)
        grid.add(
            "LEC - Summer 2025", when, game(a, b, ["Kennen", "Vi", "Azir", "Jinx", "Nami"], B5)
        )
    # Gnar beats Aatrox in lane: five meetings, Beta's top ahead by 1,500 at 15
    for i in range(5):
        gold = {"Alptop": 5000.0, "Bettop": 6500.0}
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5, gold_15=gold))
    # Jayce beats Renekton by more in four meetings: a strong laner against everyone
    for i in range(4):
        gold = {"Alptop": 4000.0, "Bettop": 6000.0}
        picks = ["Renekton", "Vi", "Orianna" if i < 2 else "Taliyah", "Jinx", "Nami"]
        grid.add(
            "LEC - Spring 2026",
            START + timedelta(days=10 + i),
            game(a, b, picks, ["Jayce", *B5[1:]], gold_15=gold),
        )
    return counters_of(grid)


# 20 steps: `first` bans `ban` at step 1; every other champion is unique to the game
def full_game(first: str, second: str, number: int, ban: str, winner: str) -> GameIn:
    actions = []
    for step in ORDER:
        team = first if step.slot == "A" else second
        champion = ban if step.seq == 1 else f"G{number}S{step.seq}"
        actions.append(ActionIn(kind=step.kind, team=team, champion=champion))
    return GameIn(blue=first, red=second, first_pick=first, actions=actions, winner=winner)


def test_cover_uses_each_champion_once() -> None:
    short = cover({"A": {"x", "y"}, "B": {"x"}}, 2)
    assert (short.filled, short.total) == (2, 4)
    full = cover({"A": {"x", "y"}, "B": {"z", "w"}}, 2)
    assert (full.filled, full.total) == (4, 4)


def test_comfort_is_the_decayed_pool_across_seasons(counts: CounterDao) -> None:
    s = LedgerIn(teams=(A, B), best_of=3, game1_holder=A)
    mid = {c.player: c for c in build_ledger(counts, s).comfort_left[A]}["Alpmid"]
    # Azir: three games last season, still recent for the player; Orianna and Taliyah: two each
    assert mid.champions == ["Ahri", "Azir", "Orianna", "Taliyah"]
    assert mid.left == 4

    g1 = full_game(A, B, 1, "Zed", winner=B)
    g1.actions[6] = ActionIn(kind="pick", team=A, champion="Ahri")
    s = LedgerIn(teams=(A, B), best_of=3, game1_holder=A, games=[g1])
    mid = {c.player: c for c in build_ledger(counts, s).comfort_left[A]}["Alpmid"]
    assert mid.left == 3
    assert "Ahri" not in mid.champions


def test_ledger_banned_vs_locked(counts: CounterDao) -> None:
    g1 = full_game(A, B, 1, "Zed", winner=B)
    g1.actions[6] = ActionIn(kind="pick", team=A, champion="Ahri")
    live = GameIn(
        blue=A, red=B, first_pick=A, actions=[ActionIn(kind="ban", team=A, champion="Gnar")]
    )
    ledger = build_ledger(
        counts, LedgerIn(teams=(A, B), best_of=3, game1_holder=A, games=[g1, live])
    )
    assert "Ahri" in ledger.locked
    assert "Ahri" not in ledger.banned
    assert ledger.banned == ["Gnar"]
    assert "Gnar" not in ledger.locked
    assert "Zed" not in ledger.locked  # banned in game 1: open again


def test_lane_answers_come_from_lane_strength(counts: CounterDao) -> None:
    answers = lane_answers(counts, "top", "Aatrox")
    # Gnar: 7,500 over 8 lane games + 40 = 156; Aatrox -7,500 / 45 = -167; gap 323, plus the
    # pair's extra (7,500 - 5 x 323) / (5 + 160) = 36
    assert [c.champion for c in answers] == ["Gnar", "Jayce"]
    assert answers[0].edge_gold == 359
    assert x_of_n(answers[0].met) == "5/5"
    assert answers[1].met.total == 0  # Jayce never met Aatrox: its lane strength alone
    assert [c.champion for c in lane_answers(counts, "top", "Renekton")] == ["Jayce", "Gnar"]
    assert lane_answers(counts, "top", "Gnar") == []


def test_answers_left_and_new_on_stage(counts: CounterDao) -> None:
    g1 = full_game(A, B, 1, "Zed", winner=B)
    g1.actions[6] = ActionIn(kind="pick", team=A, champion="Ahri")
    live = GameIn(
        blue=A,
        red=B,
        first_pick=A,
        actions=[
            *[
                ActionIn(kind="ban", team=x, champion=c)
                for x, c in zip(
                    [A, B] * 3, ["Zed", "Lux", "Kayn", "Zoe", "Yone", "Vex"], strict=True
                )
            ],
            ActionIn(kind="pick", team=A, champion="Aatrox"),
            ActionIn(kind="pick", team=B, champion="Renekton"),
        ],
    )
    s = LedgerIn(teams=(A, B), best_of=3, game1_holder=A, games=[g1, live])
    ledger = build_ledger(counts, s)
    aatrox = next(x for x in ledger.answers_left if x.champion == "Aatrox")
    assert aatrox.gone == []
    assert [c.champion for c in aatrox.open] == ["Gnar", "Jayce"]
    gnar = aatrox.open[0]
    assert (gnar.edge_gold, gnar.lane_games, gnar.own_games) == (359, 8, 5)
    assert x_of_n(gnar.met) == "5/5"
    renekton = next(x for x in ledger.answers_left if x.champion == "Renekton")
    assert "Jayce" in [c.champion for c in renekton.open]
    stage = next(x for x in ledger.new_on_stage if x.team == A)
    assert (stage.game_number, stage.expected, stage.picks) == (1, 1, 5)
    assert "safe" not in ledger.model_dump_json().lower()


def test_an_answer_picked_this_game_is_gone(counts: CounterDao) -> None:
    live = GameIn(
        blue=A,
        red=B,
        first_pick=A,
        actions=[
            *[
                ActionIn(kind="ban", team=x, champion=c)
                for x, c in zip(
                    [A, B] * 3, ["Zed", "Lux", "Kayn", "Zoe", "Yone", "Jayce"], strict=True
                )
            ],
            ActionIn(kind="pick", team=A, champion="Aatrox"),
        ],
    )
    s = LedgerIn(teams=(A, B), best_of=3, game1_holder=A, games=[live])
    aatrox = build_ledger(counts, s).answers_left[0]
    assert aatrox.gone == ["Jayce"]
    assert [c.champion for c in aatrox.open] == ["Gnar"]


def test_next_game_lists_open_champions_per_seat_of_the_latest_lineup(counts: CounterDao) -> None:
    assert build_ledger(counts, LedgerIn(teams=(A, B))).next_game.teams == {}
    g1 = full_game(A, B, 1, "Zed", winner=B)
    g1.actions[6] = ActionIn(kind="pick", team=A, champion="Aatrox")
    live = GameIn(
        blue=A, red=B, first_pick=A, actions=[ActionIn(kind="ban", team=A, champion="Gnar")]
    )
    ledger = build_ledger(
        counts, LedgerIn(teams=(A, B), best_of=3, game1_holder=A, games=[g1, live])
    )
    shown = ledger.next_game.teams[A]
    assert [p.role for p in shown] == ["top", "jungle", "mid", "bot", "support"]
    assert [p.player for p in shown] == ["Alptop", "Alpjungle", "Alpmid", "Alpbot", "Alpsupport"]
    top = shown[0].champions
    assert "Aatrox" not in top  # locked by game 1
    assert "Gnar" in top  # banned now, open next game
    assert 0 < len(top) <= 10


def test_instead_names_three_open_picks_once_a_pool_champion_is_gone(counts: CounterDao) -> None:
    mid = {c.player: c for c in build_ledger(counts, LedgerIn(teams=(A, B))).comfort_left[A]}
    assert (mid["Alpmid"].denied, mid["Alpmid"].instead) == ([], [])  # nothing gone yet
    g1 = full_game(A, B, 1, "Zed", winner=B)
    g1.actions[6] = ActionIn(kind="pick", team=A, champion="Ahri")
    live = GameIn(
        blue=A, red=B, first_pick=A, actions=[ActionIn(kind="ban", team=A, champion="Orianna")]
    )
    ledger = build_ledger(
        counts, LedgerIn(teams=(A, B), best_of=3, game1_holder=A, games=[g1, live])
    )
    mid = {c.player: c for c in ledger.comfort_left[A]}["Alpmid"]
    assert mid.denied == ["Ahri", "Orianna"]  # locked by game 1, banned now
    assert mid.left == 3  # a ban does not leave `champions`
    assert 0 < len(mid.instead) <= 3
    assert not set(mid.instead) & {"Ahri", "Orianna"}
    top = {c.player: c for c in ledger.comfort_left[A]}["Alptop"]
    assert (top.denied, top.instead) == ([], [])


def test_plan_has_one_card_per_remaining_game(counts: CounterDao) -> None:
    fresh = LedgerIn(teams=(A, B), best_of=3, game1_holder=A)
    assert build_ledger(counts, fresh).plan == {}
    g1 = full_game(A, B, 1, "Zed", winner=B)
    plan = build_ledger(counts, LedgerIn(teams=(A, B), best_of=3, game1_holder=A, games=[g1])).plan
    assert [c.game_number for c in plan[A]] == [2, 3]  # one card per remaining game of the Bo3
    card = plan[A][0]
    assert set(plan) == {A, B}
    assert card.pressure is None  # before game 3
    assert [r.role for r in card.stress] == ["top", "jungle", "mid", "bot", "support"]
    assert all(r.top not in r.cover for r in card.stress)
    assert card.goals == [] or {g.first for g in card.goals} <= {"herald", "grubs", "dragon"}


@pytest.mark.parametrize("best_of", [1, 3, 5])
def test_the_last_game_leaves_nothing_to_plan(counts: CounterDao, best_of: BestOf) -> None:
    played = [
        full_game(A, B, number, "Zed", winner=A if number % 2 else B)
        for number in range(1, best_of)
    ]
    last = GameIn(blue=A, red=B, first_pick=A, actions=[])
    series = LedgerIn(teams=(A, B), best_of=best_of, game1_holder=A, games=[*played, last])
    assert build_ledger(counts, series).plan == {}


def test_the_plan_counts_a_champion_picked_now_as_gone(
    counts: CounterDao, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen: list[dict] = []
    monkeypatch.setattr(ledger_service, "build_plan", lambda *args: seen.append(args[-1]) or {})
    g1 = full_game(A, B, 1, "Zed", winner=B)
    bans = ["Zed", "Lux", "Kayn", "Zoe", "Yone", "Jayce"]
    start = build_ledger(counts, LedgerIn(teams=(A, B), best_of=3, game1_holder=A, games=[g1]))
    own = {c.player: c for c in start.comfort_left[A]}["Alpmid"].champions[0]
    seen.clear()
    for champion in ("Teemo", own):
        live = GameIn(
            blue=A,
            red=B,
            first_pick=A,
            actions=[
                *[
                    ActionIn(kind="ban", team=x, champion=c)
                    for x, c in zip([A, B] * 3, bans, strict=True)
                ],
                ActionIn(kind="pick", team=A, champion=champion),
            ],
        )
        build_ledger(counts, LedgerIn(teams=(A, B), best_of=3, game1_holder=A, games=[g1, live]))
    before, after = (s[A]["Alpmid"][0] for s in seen)
    assert after == before - 1


def test_pressure_names_the_alone_fewest_open_pool() -> None:
    found = pressure({"a": (1, 4), "b": (3, 4), "c": (2, 5)})
    assert found is not None
    assert (found.player, found.open.count, found.open.total) == ("a", 1, 4)
    assert pressure({"a": (1, 4), "b": (1, 4), "c": (2, 5)}) is None
    assert pressure({"a": (1, 4), "b": (3, 4)}) is None


def test_bo5_ledger_has_series_state_pools_sides_and_plan_to_game_five(counts: CounterDao) -> None:
    g1 = full_game(A, B, 1, "Zed", winner=B)
    g1.actions[6] = ActionIn(kind="pick", team=A, champion="Ahri")
    g2 = full_game(A, B, 2, "Zed", winner=A)
    g2 = g2.model_copy(update={"blue": B, "red": A})  # side and pick order are separate
    s = LedgerIn(teams=(A, B), best_of=5, game1_holder=A, games=[g1, g2])
    ledger = build_ledger(counts, s)
    assert (ledger.state.best_of, ledger.state.game_number) == (5, 3)
    assert ledger.state.wins == {A: 1, B: 1}
    assert [
        (g.game_number, g.blue, g.first_pick, g.first_selection_holder) for g in ledger.side_by_game
    ] == [
        (1, A, A, A),
        (2, B, A, A),  # game 1 loser holds First Selection
    ]
    mid = {(p.game_number, p.player): p.open for p in ledger.pool_by_game if p.team == A}
    assert mid[(1, "Alpmid")].count == mid[(1, "Alpmid")].total  # nothing locked at game 1
    assert mid[(2, "Alpmid")].count == mid[(1, "Alpmid")].count - 1  # Ahri locked by game 1
    assert {p.game_number for p in ledger.pool_by_game} == {1, 2}
    assert [c.game_number for c in ledger.plan[A]] == [3, 4, 5]
    over = LedgerIn(
        teams=(A, B), best_of=3, game1_holder=A, games=[g1, full_game(A, B, 2, "Zed", winner=B)]
    )
    done = build_ledger(counts, over)
    assert done.state.over
    assert done.plan == {}
