from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

import pytest

from lol_draft.core.draft import ORDER
from lol_draft.core.evidence import Evidence, Share
from lol_draft.core.rating import READY
from lol_draft.evaluate.ban_impact import ban_impact_test
from lol_draft.evaluate.draft_lists import score_game
from lol_draft.evaluate.draft_score import Report, Score
from lol_draft.evaluate.draft_walk import evaluate
from lol_draft.evaluate.markdown import draft_lists, served
from lol_draft.evaluate.plain_lists import league_list, team_list
from lol_draft.evaluate.played import Played
from lol_draft.evaluate.shrink import _season, shrink_test
from lol_draft.evaluate.win_draft import _draft_gaps, win_draft_test
from lol_draft.evaluate.win_estimate import win_estimate_test
from lol_draft.schemas.drafter import Option
from lol_draft.schemas.enums import CheckKey, EvalKind, Scope, TestStatistic
from lol_draft.schemas.evaluation import EvalRow, TestNote
from lol_draft.services.draft.counts import Counts
from lol_draft.services.draft.scoring import Drafter
from lol_draft.services.rows import TeamGame
from support.build_db import BuildDb, Side
from support.drafts import US, counts
from support.grid import FakeGrid, FakeTeam, build_of, game

if TYPE_CHECKING:
    from pathlib import Path

    from lol_draft.services.draft.situation import Situation

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)


def test_evaluation_scores_every_step_against_the_league_list(
    tmp_path: Path,
) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    for i in range(6):
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5))
    result = evaluate(build_of(grid), start=START + timedelta(days=3))
    rows = result.rows
    tests = {(r.kind, r.phase, r.lists, r.shown) for r in rows}
    assert (EvalKind.ban_in_list, 1, Scope.all, 5) in tests
    assert (EvalKind.pick_in_list, 1, Scope.all, 5) in tests
    picks = next(r for r in rows if r.kind == EvalKind.pick_in_list and r.lists == Scope.all)
    assert picks.hit.total > 0
    assert picks.hit.count == picks.hit.total  # the same five every game
    assert picks.league is not None
    assert picks.team is not None
    assert picks.team.count == picks.team.total  # the team picked the same five in its last games
    assert picks.team_gain == 0.0
    bans = next(r for r in rows if r.kind == EvalKind.ban_in_list and r.phase == 1)
    assert bans.team is not None
    assert [h.step for h in result.by_step] == list(range(1, 21))
    assert all(h.hit.total > 0 for h in result.by_step)


def test_evaluation_does_not_score_a_pick_only_shown_below_the_floor(tmp_path: Path) -> None:
    a, b, c, d = (FakeTeam.of(name) for name in ("Alpha", "Beta", "Gamma", "Delta"))
    grid = FakeGrid(tmp_path)
    grid.add(
        "LEC - Spring 2026",
        START,
        game(a, b, ["OneOff", *A5[1:]], ["Gnar", *B5[1:]]),
    )
    for i, picks in enumerate(
        (("MetaA", "MetaB"), ("MetaA", "MetaB"), ("MetaC", "MetaD"), ("MetaC", "MetaD")),
        start=1,
    ):
        grid.add(
            "LEC - Spring 2026",
            START + timedelta(days=i),
            game(c, d, [picks[0], *A5[1:]], [picks[1], *B5[1:]]),
        )
    scored_at = START + timedelta(days=5)
    grid.add(
        "LEC - Spring 2026",
        scored_at,
        game(a, b, ["OneOff", *A5[1:]], B5),
    )

    result = evaluate(build_of(grid), start=scored_at)

    first_pick = next(hit for hit in result.by_step if hit.step == 7)
    assert first_pick.hit.count == 0


def test_evaluation_skips_games_with_unknown_seasons(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    grid.add("LEC - Spring", START, game(a, b, A5, B5))

    result = evaluate(build_of(grid), start=START)

    assert result.rows == []
    assert result.by_step == []


def test_ban_names_gone_scores_the_shown_list_when_league_list_is_short(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        Drafter,
        "bans",
        lambda *_: [Option(champion="Shown", role=None, why=[], rate=Share(count=0, total=0))],
    )
    drafter = Drafter(Counts())
    draft = [
        {
            "game": "g",
            "team": "a" if step.slot == "A" else "b",
            "kind": step.kind,
            "champion": f"c{step.seq}",
            "role": "top" if step.kind == "pick" else None,
        }
        for step in ORDER
    ]
    score = Score()

    score_game(
        drafter, Played(draft, {}, set(), {("s", "a"): set(), ("s", "b"): set()}, "s", 2026), score
    )

    key = (2026, EvalKind.ban_names_gone, 1, Scope.all, 5)
    assert score.ours[key] == [0, 6]


def test_games_with_tied_start_times_are_scored_before_either_is_counted(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    a, b, c, d = (FakeTeam.of(name) for name in ("Alpha", "Beta", "Gamma", "Delta"))
    grid = FakeGrid(tmp_path)
    grid.add("LEC - Spring 2026", START, game(a, b, A5, B5))
    grid.add("LEC - Spring 2026", START, game(c, d, A5, B5))
    seen_games = []
    bans = Drafter.bans

    def observe_counts(drafter: Drafter, s: Situation, shown: int = 5) -> list[Option]:
        if s.seq == 1:
            seen_games.append(drafter.c.games())
        return bans(drafter, s, shown)

    monkeypatch.setattr(Drafter, "bans", observe_counts)

    evaluate(build_of(grid), start=START)

    assert seen_games == [0, 0]


def test_role_first_counts_either_role_of_a_double_pick(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(Drafter, "bans", lambda *_: [])
    monkeypatch.setattr(Drafter, "pick_lists", lambda *_: ({}, {}))
    monkeypatch.setattr(Drafter, "role_order", lambda *_: ["top"])
    drafter = Drafter(Counts())
    draft = []
    for step in ORDER:
        team = "a" if step.slot == "A" else "b"
        role = {8: "bot", 9: "top"}.get(step.seq, "support") if step.kind == "pick" else None
        draft.append(
            {"game": "g", "team": team, "kind": step.kind, "champion": f"c{step.seq}", "role": role}
        )
    score = Score()
    score_game(
        drafter, Played(draft, {}, set(), {("s", "a"): set(), ("s", "b"): set()}, "s", 1), score
    )
    hits = [v for k, v in score.ours.items() if k[1] == EvalKind.role_first]
    assert [sum(v[0] for v in hits), sum(v[1] for v in hits)] == [2, 10]


def test_role_first_ignores_a_pick_followed_by_a_ban(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(Drafter, "bans", lambda *_: [])
    monkeypatch.setattr(Drafter, "pick_lists", lambda *_: ({}, {}))
    monkeypatch.setattr(Drafter, "role_order", lambda *_: ["top"])
    drafter = Drafter(Counts())
    draft = []
    for step in ORDER:
        team = "a" if step.slot == "A" else "b"
        role = "top" if step.seq == 13 else "support" if step.kind == "pick" else None
        draft.append(
            {"game": "g", "team": team, "kind": step.kind, "champion": f"c{step.seq}", "role": role}
        )
    score = Score()
    score_game(
        drafter, Played(draft, {}, set(), {("s", "a"): set(), ("s", "b"): set()}, "s", 1), score
    )
    hits = [v for k, v in score.ours.items() if k[1] == EvalKind.role_first]
    assert sum(v[0] for v in hits) == 0


def test_scored_games_seat_each_player_by_the_role_they_drafted(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen_lineups = []

    def observe(_: Drafter, s: Situation, _shown: int = 5) -> list[Option]:
        seen_lineups.append(s.lineups)
        return []

    monkeypatch.setattr(Drafter, "bans", observe)
    monkeypatch.setattr(Drafter, "pick_lists", lambda *_: ({}, {}))
    monkeypatch.setattr(Drafter, "role_order", lambda *_: [])
    draft = []
    for step in ORDER:
        team = "a" if step.slot == "A" else "b"
        pick = step.kind == "pick"
        draft.append(
            {
                "game": "g",
                "team": team,
                "kind": step.kind,
                "champion": f"c{step.seq}",
                "role": "top" if pick and step.seq in (7, 8) else ("mid" if pick else None),
            }
        )
    lineup = {("a", "c7"): "a-top", ("b", "c8"): "b-top"}

    score_game(
        Drafter(Counts()),
        Played(draft, lineup, set(), {("s", "a"): set(), ("s", "b"): set()}, "s", 2026),
        Score(),
    )

    seats = seen_lineups[0]
    assert {r: s.player for r, s in seats["a"].items()} == {"top": "a-top"}
    assert {r: s.player for r, s in seats["b"].items()} == {"top": "b-top"}


def test_report_gives_series_spans_and_hits_patch_by_patch(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    for i in range(6):
        patch = "16.1" if i < 3 else "16.2" if i < 5 else "16.3"
        grid.add(
            "LEC - Spring 2026",
            START + timedelta(days=i),
            game(a, b, A5, B5, patch=patch),
        )
    report = Report()
    result = evaluate(build_of(grid), start=START + timedelta(days=1), report=report)
    row = next(
        r
        for r in result.rows
        if r.kind == EvalKind.pick_in_list and r.lists == Scope.all and r.phase == 1
    )
    low, high = report.spans[row.season, row.kind, 1, Scope.all, 5]
    assert low <= high <= 1
    assert list(dict.fromkeys(p for p, *_ in report.patches)) == ["16.1", "16.2", "16.3"]
    hits = {(p, kind, phase): (x, n) for p, kind, phase, x, n in report.patches}
    assert hits["16.1", EvalKind.pick_in_list, 1][1] == 2 * 6
    assert hits["16.2", EvalKind.pick_in_list, 1][1] == 2 * 6
    assert hits["16.3", EvalKind.pick_in_list, 1][1] == 6  # one game: listed


def test_the_team_list_keeps_the_teams_own_picks_ahead_of_the_leagues() -> None:
    c = counts()
    own = team_list(c, US, 1, "top", set())
    assert own[0] == "Aatrox"
    assert team_list(c, US, 1, "top", {"Aatrox"})[0] != "Aatrox"
    assert team_list(c, US, 1, None, set())[:2] == ["Kayn", "Yone"]
    unknown = team_list(c, "nobody", 1, None, set())
    assert set(unknown) == set(league_list(c, "ban", 1, None, set()))


def test_markdown_shows_the_span_and_the_patch_table() -> None:
    row = EvalRow(
        key=CheckKey.draft_lists,
        season=2026,
        kind=EvalKind.pick_in_list,
        phase=1,
        lists=Scope.all,
        shown=5,
        hit=Share(count=8, total=10),
        league=None,
        gain=None,
        gain_low=None,
        gain_high=None,
        evidence=Evidence.untested,
    )
    report = Report(
        spans={(2026, EvalKind.pick_in_list, 1, Scope.all, 5): (0.5, 0.9)},
        patches=[("16.1", EvalKind.pick_in_list, 1, 8, 10)],
    )
    text = draft_lists([row], report)
    assert "8/10 (50%-90%)" in text
    assert "| 16.1 |" in text
    assert "8/10" in text.split("per patch", 1)[1]


def test_the_next_game_shortlist_is_scored_from_game_two_of_a_series(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    for i in range(4):
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5))
    # Fearless: game 2 of the series uses the champions the first did not
    grid.add(
        "LEC - Spring 2026",
        START + timedelta(days=10),
        game(a, b, A5, B5),
        game(a, b, ["Camille", *A5[1:]], ["Gnar", *B5[1:]]),
    )
    result = evaluate(build_of(grid), start=START + timedelta(days=10))
    row = next(r for r in result.rows if r.kind == EvalKind.next_game_in_list)
    assert row.key == CheckKey.next_game
    assert (row.phase, row.shown) == (None, 10)
    assert row.hit.total == 10  # game 2 only, five picks a team
    assert row.league is not None
    assert row.league.total == 10


def test_instead_is_scored_when_a_pool_champion_of_the_player_is_gone(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    for i in range(4):
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5))
    # game 2 of a series: Alpha's top left Aatrox in game 1, so it is gone and the pool is short
    grid.add(
        "LEC - Spring 2026",
        START + timedelta(days=10),
        game(a, b, A5, B5),
        game(a, b, ["Camille", *A5[1:]], B5),
    )
    result = evaluate(build_of(grid), start=START + timedelta(days=10))
    row = next(r for r in result.rows if r.kind == EvalKind.instead_in_list)
    assert row.key == CheckKey.instead
    assert (row.phase, row.shown) == (None, 3)
    assert 0 < row.hit.total <= 10
    assert row.league is not None


def test_a_lane_flag_is_scored_against_who_led_the_lane_at_15(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    ahead = {"Alptop": 9000.0, "Bettop": 6000.0}
    behind = {"Alptop": 6000.0, "Bettop": 9000.0}
    for i in range(12):
        grid.add("LEC - Spring 2026", START + timedelta(days=i), game(a, b, A5, B5, gold_15=ahead))
    # Aatrox led Gnar in all 12 meetings: 12 meetings earlier flag it in both scored games
    for day, gold in ((20, ahead), (21, behind)):
        grid.add("LEC - Spring 2026", START + timedelta(days=day), game(a, b, A5, B5, gold_15=gold))
    result = evaluate(build_of(grid), start=START + timedelta(days=20))
    note = next(t for t in result.tests if t.key == CheckKey.lane_flag)
    led = note.hit
    assert led is not None
    assert (led.count, led.total) == (1, 2)
    assert note.evidence == Evidence.untested  # two series give no interval


def test_the_served_tests_are_listed_with_their_counts() -> None:
    note = TestNote(
        key=CheckKey.lane_flag,
        evidence=Evidence.repeats,
        statistic=TestStatistic.share,
        value=0.657,
        low=0.5854,
        high=0.7,
        hit=Share(count=138, total=210),
    )
    text = served([note])
    assert "| lane_flag | repeats | share 0.657 [0.5854, 0.7] | hit 138/210 |" in text
    small = note.model_copy(update={"value": -5.9e-05, "low": None, "high": None})
    assert "share -0.000059 |" in served([small])


def test_the_win_estimate_is_called_walk_forward_and_binned(tmp_path: Path) -> None:
    db = BuildDb()
    for i in range(40):
        blue, red = ("a", "b") if i % 2 else ("b", "a")
        winner = "blue" if i % 2 else "red"
        db.game(Side(blue, list("ABCDE")), Side(red, list("FGHIJ")), winner=winner)
    note = win_estimate_test(db.write(tmp_path / "build.duckdb"))
    assert note.key == CheckKey.win_estimate
    # team a always wins: every game after the first READY ones is called, none from its own result
    assert note.hit is not None
    assert note.hit.total == 40 - READY
    assert note.hit.count == note.hit.total
    assert sum(b.rate.total for b in note.bands) == 2 * (40 - READY)
    assert note.score is not None
    assert note.baseline is not None
    assert note.score < note.baseline
    assert note.evidence == Evidence.estimated


def test_win_estimate_is_untested_when_called_games_have_no_season(tmp_path: Path) -> None:
    db = BuildDb()
    for _ in range(20):
        db.game(Side("a", list("ABCDE")), Side("b", list("FGHIJ")))
        db.games[-1]["season"] = None

    note = win_estimate_test(db.write(tmp_path / "build.duckdb"))

    assert (note.key, note.evidence) == (CheckKey.win_estimate, Evidence.untested)


def test_draft_gaps_do_not_share_champion_results_at_the_same_start_time() -> None:
    rows = [
        {
            "started_at": START + timedelta(days=i),
            "game": f"history-{i}",
            "series": f"history-{i}",
            "season": 2026,
            "blue": "a",
            "red": "b",
            "winner": "b",
        }
        for i in range(10)
    ]
    at = START + timedelta(days=10)
    rows.extend(
        {
            "started_at": at,
            "game": game,
            "series": game,
            "season": 2026,
            "blue": "a",
            "red": "b",
            "winner": "a",
        }
        for game in ("same-1", "same-2")
    )
    drafts = {row["game"]: {"a": ["Aatrox"]} for row in rows}

    gaps = {called.game: gap for called, gap in _draft_gaps(rows, drafts)}

    assert gaps["same-1"] == gaps["same-2"]


def test_the_draft_term_is_untested_with_one_season_to_score_and_none_to_fit(
    tmp_path: Path,
) -> None:
    db = BuildDb()
    for _ in range(30):
        db.game(Side("a", list("ABCDE")), Side("b", list("FGHIJ")), winner="blue")
    note = win_draft_test(db.write(tmp_path / "build.duckdb"))
    assert (note.key, note.evidence) == (CheckKey.win_draft, Evidence.untested)


def test_the_draft_brier_reports_scored_games_and_series(tmp_path: Path) -> None:
    db = BuildDb()
    for season in (2025, 2026):
        for i in range(12):
            db.game(
                Side("a", list("ABCDE")),
                Side("b", list("FGHIJ")),
                season=season,
                series=f"{season}-{i}",
            )

    note = win_draft_test(db.write(tmp_path / "build.duckdb"))

    assert note.games == 12
    assert note.clusters == 12


def test_the_ban_impact_line_counts_pool_champions_banned_and_open(tmp_path: Path) -> None:
    db = BuildDb()
    for _ in range(2):
        db.game(Side("a", list("ABCDE")), Side("b", list("FGHIJ")))
    db.game(Side("a", list("ABCDE"), bans=["F"]), Side("b", list("FGHIJ")))
    note = ban_impact_test(db.write(tmp_path / "build.duckdb"))
    assert note.key == CheckKey.ban_impact
    assert note.hit is not None
    assert note.league is not None
    assert (note.hit.count, note.hit.total) == (0, 1)
    assert note.league.total == 9  # only the third game has pools: a 5 open, b 4
    assert note.evidence == Evidence.untested  # one series gives no interval


def test_the_shrink_test_needs_a_season_to_choose_on_and_one_to_score(tmp_path: Path) -> None:
    one = BuildDb()
    for _ in range(12):
        one.game(Side("a", list("ABCDE")), Side("b", list("FGHIJ")))
    note = shrink_test(one.write(tmp_path / "one.duckdb"))
    assert (note.key, note.evidence) == (CheckKey.champion_shrink, Evidence.untested)
    two = BuildDb()
    for season in (2025, 2026):
        for _ in range(12):
            two.game(Side("a", list("ABCDE")), Side("b", list("FGHIJ")), season=season)
    note = shrink_test(two.write(tmp_path / "two.duckdb"))
    assert (note.statistic, note.season) == (TestStatistic.brier_gain, 2026)
    assert note.baseline is not None
    assert note.score is not None
    assert note.games
    assert note.clusters


def test_shrink_scores_both_teams_before_updating_game_history() -> None:
    games = [
        [
            TeamGame(
                game=f"g{i}",
                team=team,
                opponent=opponent,
                event="event",
                season=2026,
                number=i + 1,
                red=team == "b",
                won=False,
                first_pick=False,
                after_loss=False,
                after_win=False,
                locked=set(),
                series=f"series-{i}",
                own={("pick", 1): {champion}},
            )
            for team, opponent, champion in (
                ("a", "b", "A" if i < 8 else "C"),
                ("b", "a", "B"),
            )
        ]
        for i in range(9)
    ]

    forward = [row for game in games for row in game]
    reversed_sides = [row for game in games for row in reversed(game)]

    actual, reversed_order = _season(forward, (80,)), _season(reversed_sides, (80,))
    assert actual.keys() == reversed_order.keys()
    for series, values in actual.items():
        assert values[0][1] == reversed_order[series][0][1]
        assert values[0][0] == pytest.approx(reversed_order[series][0][0])
