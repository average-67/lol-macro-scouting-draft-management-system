from datetime import UTC, datetime, timedelta

import pytest

from lol_draft.engine.counters import lane_counters
from lol_draft.engine.ledger import GAMES2_NOTE, build_ledger, cover
from lol_draft.engine.rules import ActionIn, GameIn, SeriesIn
from lol_draft.engine.tables import Tables
from lol_draft.order import ORDER
from support.grid import FakeGrid, FakeTeam, game, tables_of

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)
AS_OF = START + timedelta(days=60)


@pytest.fixture(scope="module")
def world(tmp_path_factory: pytest.TempPathFactory) -> tuple[Tables, FakeTeam, FakeTeam]:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path_factory.mktemp("ledger"))
    # last season: Alpha's mid on Azir three times, not comfort this season
    for i in range(3):
        when = START - timedelta(days=200 - i)
        grid.add(
            "LEC - Summer 2025", when, game(a, b, ["Kennen", "Vi", "Azir", "Jinx", "Nami"], B5)
        )
    # Gnar beats Aatrox in lane: three meetings, Beta's top ahead by 1,000 at 15
    for i in range(3):
        gold = {"Alptop": 5000.0, "Bettop": 6000.0}
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5, gold_15=gold))
    # Jayce beats Renekton by more, but only twice: too few meetings
    for i in range(2):
        gold = {"Alptop": 4000.0, "Bettop": 6000.0}
        picks = ["Renekton", "Vi", "Orianna", "Jinx", "Nami"]
        grid.add(
            "LEC - Spring 2026",
            START + timedelta(days=10 + i),
            game(a, b, picks, ["Jayce", *B5[1:]], gold_15=gold),
        )
    return tables_of(grid), a, b


def full_game(first: str, second: str, number: int, ban: str, winner: str) -> GameIn:
    """20 steps: `first` bans `ban` at step 1; every other champion is unique to the game."""
    actions = []
    for step in ORDER:
        team = first if step.slot == "A" else second
        champion = ban if step.seq == 1 else f"G{number}S{step.seq}"
        actions.append(ActionIn(kind=step.kind, team=team, champion=champion))
    return GameIn(blue=first, red=second, first_pick=first, actions=actions, winner=winner)


def test_cover_uses_each_champion_once() -> None:
    short = cover({"A": {"x", "y"}, "B": {"x"}}, 2)
    assert (short.filled, short.total) == (2, 4)
    assert short.short == ["A", "B"]
    full = cover({"A": {"x", "y"}, "B": {"z", "w"}}, 2)
    assert (full.filled, full.total, full.short) == (4, 4, [])


def test_streak_ended_after_two_bans(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, a, b = world
    games = [
        full_game(a.tid, b.tid, 1, "Zed", winner=a.tid),
        full_game(b.tid, a.tid, 2, "Lux", winner=b.tid),
    ]
    # game 2: Beta first, so Alpha bans at step 2; put Zed there too
    games[1].actions[1] = ActionIn(kind="ban", team=a.tid, champion="Zed")
    third = GameIn(blue=a.tid, red=b.tid, first_pick=a.tid)
    s = SeriesIn(teams=(a.tid, b.tid), best_of=5, game1_holder=a.tid, games=[*games, third])
    ledger = build_ledger(t, s, AS_OF)
    ended = [(e.team, e.champion) for e in ledger.streak_ended]
    assert (a.tid, "Zed") in ended
    assert all(c != "Lux" for _, c in ended)  # banned once only
    assert "80% of 728" in ledger.streak_ended[0].baseline


def test_comfort_is_three_games_this_league_season(
    world: tuple[Tables, FakeTeam, FakeTeam],
) -> None:
    t, a, b = world
    s = SeriesIn(teams=(a.tid, b.tid), best_of=3, game1_holder=a.tid)
    mid = {c.player: c for c in build_ledger(t, s, AS_OF).comfort_left[a.tid]}["Alpmid"]
    assert mid.champions == ["Ahri"]  # Azir: last season; Orianna: 2 games
    assert mid.left == 1
    assert mid.band is not None
    assert mid.band.label == "176/569 picks new on stage"

    g1 = full_game(a.tid, b.tid, 1, "Zed", winner=b.tid)
    g1.actions[6] = ActionIn(kind="pick", team=a.tid, champion="Ahri")
    s = SeriesIn(teams=(a.tid, b.tid), best_of=3, game1_holder=a.tid, games=[g1])
    mid = {c.player: c for c in build_ledger(t, s, AS_OF).comfort_left[a.tid]}["Alpmid"]
    assert mid.left == 0
    assert "often players with no comfort pool" in mid.text


def test_games2_note_only_in_game_two(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, a, b = world
    s = SeriesIn(teams=(a.tid, b.tid), best_of=5, game1_holder=a.tid)
    assert build_ledger(t, s, AS_OF).note_games2 is None
    g1 = full_game(a.tid, b.tid, 1, "Zed", winner=a.tid)
    s = SeriesIn(teams=(a.tid, b.tid), best_of=5, game1_holder=a.tid, games=[g1])
    assert build_ledger(t, s, AS_OF).note_games2 == GAMES2_NOTE
    g2 = full_game(b.tid, a.tid, 2, "Lux", winner=a.tid)
    s = SeriesIn(teams=(a.tid, b.tid), best_of=5, game1_holder=a.tid, games=[g1, g2])
    assert build_ledger(t, s, AS_OF).note_games2 is None


def test_lane_counter_needs_three_meetings(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, _, _ = world
    counters = lane_counters(t, AS_OF, "top", "Aatrox")
    assert [c.champion for c in counters] == ["Gnar"]
    assert counters[0].behind.label == "3/3 games"
    assert counters[0].edge_gold == 375  # 3,000 over 3 + 5 pseudo-games at 0
    assert lane_counters(t, AS_OF, "top", "Renekton") == []


def test_answers_left_and_new_on_stage(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, a, b = world
    g1 = full_game(a.tid, b.tid, 1, "Zed", winner=b.tid)
    g1.actions[6] = ActionIn(kind="pick", team=a.tid, champion="Ahri")
    live = GameIn(
        blue=a.tid,
        red=b.tid,
        first_pick=a.tid,
        actions=[
            *[
                ActionIn(kind="ban", team=x, champion=c)
                for x, c in zip(
                    [a.tid, b.tid] * 3, ["Zed", "Lux", "Kayn", "Zoe", "Yone", "Vex"], strict=True
                )
            ],
            ActionIn(kind="pick", team=a.tid, champion="Aatrox"),
            ActionIn(kind="pick", team=b.tid, champion="Renekton"),
        ],
    )
    s = SeriesIn(teams=(a.tid, b.tid), best_of=3, game1_holder=a.tid, games=[g1, live])
    ledger = build_ledger(t, s, AS_OF)
    aatrox = next(x for x in ledger.answers_left if x.champion == "Aatrox")
    assert [c.champion for c in aatrox.open] == ["Gnar"]
    assert aatrox.gone == []
    assert "Aatrox behind at 15 in 3/3 games" in aatrox.text
    renekton = next(x for x in ledger.answers_left if x.champion == "Renekton")
    assert renekton.text.endswith("No known counter (too few games)")
    stage = next(x for x in ledger.new_on_stage if x.team == a.tid)
    assert (stage.game_number, stage.expected, stage.picks) == (1, 1, 5)
    assert stage.league.label == "736/5638 picks new on stage"
    assert "safe" not in ledger.model_dump_json().lower()
