from datetime import UTC, datetime, timedelta

import pytest

from lol_draft.engine.report import K_HABIT, BucketRow, Report, build_report
from lol_draft.engine.tables import Tables
from support.grid import FakeGrid, FakePlayer, FakeTeam, game, tables_of

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)
WINTER = datetime(2026, 1, 10, tzinfo=UTC)
AS_OF = START + timedelta(days=60)


def bans(*first: str, tag: str) -> list[str | None]:
    return [*first, *(f"{tag}{i}" for i in range(5 - len(first)))]


@pytest.fixture(scope="module")
def world(tmp_path_factory: pytest.TempPathFactory) -> tuple[Tables, FakeTeam, FakeTeam]:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    c, d = FakeTeam.of("Kappa"), FakeTeam.of("Delta")
    old = FakeTeam(
        "Alpha", [FakePlayer("Oldtop"), FakePlayer("Oldjungle"), *a.players[2:]], tid=a.tid
    )
    grid = FakeGrid(tmp_path_factory.mktemp("report"))
    # winter: Alpha with two other players; Beta bans Vex every game
    for i in range(5):
        grid.add(
            "LEC - Winter 2026",
            WINTER + timedelta(days=i),
            game(old, b, A5, B5, blue_bans=bans(tag="WA"), red_bans=bans("Vex", tag="WB")),
        )
    # First Selection after a loss: Alpha ends on red 3/4, with first pick 2/4
    grid.add(
        "LEC - Winter 2026",
        WINTER + timedelta(days=10),
        game(old, b, A5, B5, winner="red"),
        game(b, old, B5, A5, winner="blue", first_pick="red"),
        game(b, old, B5, A5, winner="blue"),
    )
    grid.add(
        "LEC - Winter 2026",
        WINTER + timedelta(days=12),
        game(old, b, A5, B5, winner="red"),
        game(old, b, A5, B5, winner="red"),
        game(b, old, B5, A5, winner="blue"),
    )
    for i in range(20):
        when = START + timedelta(days=i)
        # Alpha bans Orianna 16/20 and Zed 18/20; Beta takes Orianna when Alpha leaves it
        a_bans = bans(*(["Orianna"] if i < 16 else []), *(["Zed"] if i < 18 else []), tag="SA")
        b_bans = bans(*([] if i < 16 else ["Orianna"]), "Vex", tag="SB")
        grid.add("LEC - Spring 2026", when, game(a, b, A5, B5, blue_bans=a_bans, red_bans=b_bans))
        # the league bans Orianna in every game, Zed in half
        c_bans = bans(*(["Orianna"] if i < 15 else []), *(["Zed"] if i < 10 else []), tag="SC")
        d_bans = bans(*([] if i < 15 else ["Orianna"]), tag="SD")
        grid.add(
            "LEC - Spring 2026",
            when + timedelta(hours=4),
            game(c, d, A5, B5, blue_bans=c_bans, red_bans=d_bans),
        )
    return tables_of(grid), a, b


def test_meta_line_and_habit_line(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, a, b = world
    report = build_report(t, a.tid, AS_OF, opponent=b.tid)
    lines = {line.text.split(" — ")[0]: line for line in report.habits}
    orianna = lines["Bans Orianna in phase 1"]
    assert orianna.kind == "meta"  # 16/20 against the league's 24/29
    assert orianna.rate.label == "16/20 games when open"
    assert "the league does this too" in orianna.text
    zed = lines["Bans Zed in phase 1"]
    assert zed.kind == "habit"  # 18/20 against 10/50
    assert K_HABIT == 150


def test_roster_change_drops_held(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, a, b = world
    report = build_report(t, a.tid, AS_OF)
    assert report.roster.kept == 3
    assert report.habits
    assert all(line.held is None for line in report.habits)
    bans_ = [line for line in report.habits if line.text.startswith("Bans")]
    assert all(line.text.endswith("roster changed: may not carry over") for line in bans_)
    beta = build_report(t, b.tid, AS_OF)
    vex = next(line for line in beta.habits if line.text.startswith("Bans Vex"))
    assert vex.held == "repeats"


def test_descriptions_and_buckets(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, a, _ = world
    report = build_report(t, a.tid, AS_OF)
    assert report.identity
    assert report.blind
    assert all(line.kind == "description" for line in [*report.identity, *report.blind])
    assert set(BucketRow.model_fields) == {
        "champion",
        "team_g12",
        "team_g3",
        "league_g12",
        "league_g3",
    }
    assert report.buckets


def test_first_selection_text(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, a, _ = world
    report = build_report(t, a.tid, AS_OF)
    assert (
        report.first_selection[0]
        == "As previous loser, Alpha ended on red 3/4, with first pick 2/4"
    )
    assert report.first_selection[1].startswith("League: previous losers ended on red")


def test_game1_sheet(world: tuple[Tables, FakeTeam, FakeTeam]) -> None:
    t, a, b = world
    report: Report = build_report(t, a.tid, AS_OF, opponent=b.tid)
    sheet = report.game1
    assert sheet is not None
    assert len(sheet.bans) == 10
    assert [r.marked for r in sheet.bans] == [True] * 5 + [False] * 5
    assert sheet.bans[0].champion == "Orianna"
    assert set(sheet.picks) == {p.name for p in report.roster.players}
    assert all(len(v) <= 3 for v in sheet.picks.values())
    assert 0 < len(sheet.first_picks) <= 3
    assert report.target_bans
    assert all(line.kind == "description" for line in report.target_bans)
