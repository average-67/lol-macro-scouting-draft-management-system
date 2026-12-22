from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any

from lol_draft.core.evidence import Evidence
from lol_draft.core.traits import SPECS
from lol_draft.core.windows import ALL
from lol_draft.evaluate.builds import ultimates_over_champion
from lol_draft.evaluate.events import dragon_cells
from lol_draft.evaluate.flags import flag_cells, flags_test
from lol_draft.evaluate.protect import protect_cells, protect_test
from lol_draft.evaluate.shrink import _season
from lol_draft.evaluate.traits import Pair, correlation, pairs, traits_tests
from lol_draft.schemas.enums import CheckKey, TraitKey
from lol_draft.services.rows import team_games
from support.build_db import START, BuildDb, Side

if TYPE_CHECKING:
    from pathlib import Path

A5 = ["Zed", "Yi", "Xin", "Wu", "Vi"]  # most played, ties by name: Vi, Wu, Xin
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def test_protect_scores_game_ones_after_eight_games_of_history(tmp_path: Path) -> None:
    db = BuildDb()
    for i in range(12):
        db.game(Side("a", A5), Side("b", B5, bans=["Vi"] if i >= 8 else []), series=f"s{i}")
    build = db.write(tmp_path / "build.duckdb")
    with build.connect() as conn:
        cells = protect_cells(team_games(conn, ALL))
    # games 8-11 of both teams: three picks each; b bans Vi against a's top three in all four
    banned = sum(c[0] for c in cells[2026].values())
    lists = sum(c[1] for c in cells[2026].values())
    assert (banned, lists) == (4, 24)
    # four series cannot be resampled: the test is not run
    assert protect_test(build).evidence == Evidence.untested


def test_flags_are_scored_on_the_next_event_against_the_other_teams(tmp_path: Path) -> None:
    db = BuildDb()
    for i in range(8):
        db.game(Side("a", A5, bans=["Zed"]), Side("b", B5), event="E1", series=f"e1-{i}")
    for i in range(6):
        db.game(Side("a", A5, bans=["Zed"]), Side("b", B5), event="E2", series=f"e2-{i}")
    build = db.write(tmp_path / "build.duckdb")
    with build.connect() as conn:
        cells, teams = flag_cells(team_games(conn, ALL))
    assert teams == {"a"}
    lines = list(cells[2026].values())
    assert [(c[0], c[1], c[2], c[3]) for c in lines] == [(1, 1, 0.0, 1)] * 6  # nobody else bans it
    assert flags_test(build).key == CheckKey.ban_flags


def test_a_dragon_share_the_result_does_not_explain_is_carried_to_the_next_event() -> None:
    def game(event: str, i: int, at: int = 0) -> list[dict]:
        share = {"a": 0.8, "b": 0.2}
        return [
            {
                "started_at": at + i,
                "event": event,
                "season": 2026,
                "series": f"{event}-{i}",
                "team": team,
                "win": (team == "a") == (i % 2 == 0),
                "dragon_share": share[team],
            }
            for team in ("a", "b")
        ]

    # E0 teaches the result-only line (from its 50th game) and, after it, the team's own: E1 and E2
    # are scored
    rows = [
        r
        for e, n, at in (("E0", 60, 0), ("E1", 60, 100), ("E2", 10, 200))
        for i in range(n)
        for r in game(e, i, at)
    ]
    cells, teams = dragon_cells(rows)
    assert teams == 2
    assert sum(c[0] for c in cells[2026].values()) > 0  # the team's own line beats the result's
    assert sum(c[1] for c in cells[2026].values()) == 140


def test_a_game_that_started_after_an_event_does_not_teach_its_line() -> None:
    def game(event: str, at: int) -> list[dict]:
        return [
            {
                "started_at": at,
                "event": event,
                "season": 2026,
                "series": f"{event}-{at}",
                "team": team,
                "win": team == "a",
                "dragon_share": 0.5,
            }
            for team in ("a", "b")
        ]

    # E1 starts at 1000 while E0 runs on: only E0's 40 games before 1000 are known to E1, too few
    # to teach the result-only line (100 team games needed)
    rows = [r for at in [*range(960, 1000), *range(1000, 1100)] for r in game("E0", at)]
    rows += [r for at in range(1000, 1010) for r in game("E1", at)]
    rows.sort(key=lambda r: r["started_at"])
    assert dragon_cells(rows) == ({}, 0)


def test_a_trait_that_keeps_its_order_correlates_beyond_a_flat_win_share() -> None:
    found = [Pair(f"p{i}", 2026, (float(i), 0.5), (i * 2.0 + 1, 0.5)) for i in range(12)]
    assert correlation(found) == 1.0
    assert correlation(found[:5]) is None


def test_every_trait_has_a_test_and_a_spec(tmp_path: Path) -> None:
    db = BuildDb()
    for i in range(3):
        db.game(Side("a", A5), Side("b", B5), series=f"s{i}")
    notes = traits_tests(db.write(tmp_path / "build.duckdb"))
    assert [n.key for n in notes] == [CheckKey(f"trait_{s.key}") for s in SPECS]
    assert {s.key for s in SPECS} == set(TraitKey)
    assert {n.evidence for n in notes} == {Evidence.untested}


# E2 opens while E1 is still running: a's bans in E1's last games come after E2 began
def test_flags_ignore_games_of_an_earlier_event_played_after_the_next_one_began(
    tmp_path: Path,
) -> None:
    db = BuildDb()
    late = START + timedelta(days=30)
    for i in range(8):
        bans = ["Zed"] if i == 0 else []
        db.game(Side("a", A5, bans=bans), Side("b", B5), event="E1", when=START + timedelta(days=i))
    for i in range(6):
        db.game(Side("a", A5), Side("b", B5), event="E2", when=late + timedelta(days=i))
        db.game(
            Side("a", A5, bans=["Zed"]),
            Side("b", B5),
            event="E1",
            when=late + timedelta(days=i, hours=1),
        )
    with db.write(tmp_path / "build.duckdb").connect() as conn:
        cells, teams = flag_cells(team_games(conn, ALL))
    assert (cells, teams) == ({}, set())


def test_games_that_start_together_are_no_history_for_each_other(tmp_path: Path) -> None:
    db = BuildDb()
    for i in range(7):
        db.game(Side("a", A5), Side("b", B5), when=START + timedelta(days=i))
    for _ in range(2):  # the eighth and ninth game of both teams
        db.game(Side("a", A5), Side("b", B5), when=START + timedelta(days=9))
    build = db.write(tmp_path / "build.duckdb")
    with build.connect() as conn:
        rows = team_games(conn, ALL)
    assert protect_cells(rows) == {}
    assert _season(rows, (80,)) == {}


def _trait_rows(second: datetime) -> list[dict[str, Any]]:
    return [
        {
            "player": f"p{p}",
            "event": event,
            "season": 2026,
            "started_at": at + timedelta(days=i),
            "game": f"{event}-{at}-{i}",
            "role": "mid",
            "placeholder": False,
            "win": i % 2 == 0,
            "v": float(p),
        }
        for p in range(3)
        for event, at in (("E1", START), ("E2", second))
        for i in range(8)
    ]


# E1 lasts eight days: only an E2 that opens after it leaves its eight games as history
def test_a_players_games_after_his_next_event_began_are_not_the_value_before_it() -> None:
    for second, expected in ((START + timedelta(days=30), 3), (START + timedelta(days=4), 0)):
        rows = _trait_rows(second)
        found = {(r["game"], r["player"]): {"v": r["v"]} for r in rows}
        assert len(pairs(rows, "v", found)) == expected


def test_an_ultimate_count_is_read_against_the_champions_other_players() -> None:
    def rows(player: str, used: int, games: int) -> list[dict[str, Any]]:
        return [
            {"game": f"{player}{i}", "player": player, "champion": "Ahri", "ultimates": used}
            for i in range(games)
        ]

    over = ultimates_over_champion([*rows("a", 9, 2), *rows("b", 6, 8)])
    assert over == {("a0", "a"): 3.0, ("a1", "a"): 3.0}  # b has only a's two games beside him
