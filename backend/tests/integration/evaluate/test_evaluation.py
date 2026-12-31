from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

import pytest

from lol_draft.core.draft.pools import ORDER
from lol_draft.core.numbers.evidence import Evidence, Share
from lol_draft.core.numbers.rating import READY
from lol_draft.evaluate import evaluation
from lol_draft.evaluate.draft.ban_impact import BanImpact
from lol_draft.evaluate.draft.lists import score_game
from lol_draft.evaluate.draft.plain_lists import league_list, team_list
from lol_draft.evaluate.draft.played import Played
from lol_draft.evaluate.draft.score import Report, Score
from lol_draft.evaluate.draft.steps import evaluate
from lol_draft.evaluate.forecast.win_draft import WinDraft, _draft_gaps
from lol_draft.evaluate.forecast.win_estimate import WinEstimate
from lol_draft.evaluate.habits.shrink import Shrink, _season
from lol_draft.evaluate.markdown import draft_lists, served
from lol_draft.schemas.checks.evaluation import EvalRow, TestNote
from lol_draft.schemas.enums import CheckKey, EvalKind, Scope, TestStatistic
from lol_draft.services.draft.lists.counts import Counts
from lol_draft.services.draft.lists.scoring import Drafter
from lol_draft.services.matches.rows import TeamGame
from support.drafts import US, counts
from support.lec import play
from support.world import Side, World

if TYPE_CHECKING:
    from lol_draft.services.draft.situation import Situation
    from support.world import Open

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
START = datetime(2026, 3, 1, tzinfo=UTC)


def _days(world: World, days: int, blue: Side, red: Side) -> World:
    for i in range(days):
        play(world, blue, red, START + timedelta(days=i))
    return world


def _pair(picks: list[str] = A5, others: list[str] = B5) -> tuple[Side, Side]:
    return Side("alpha", picks), Side("beta", others)


def test_evaluation_scores_every_step_against_the_league_list(
    store: Open,
) -> None:
    world = _days(World(), 6, *_pair())
    result = evaluate(store(world), start=START + timedelta(days=3))
    rows = result.rows
    tests = {(r.kind, r.phase, r.lists, r.shown) for r in rows}
    assert (EvalKind.ban_in_list, 1, Scope.all, 5) in tests
    assert (EvalKind.pick_in_list, 1, Scope.all, 5) in tests
    picks = next(r for r in rows if r.kind == EvalKind.pick_in_list and r.lists == Scope.all)
    assert picks.hit.total > 0
    assert picks.hit.count == picks.hit.total
    assert picks.league is not None
    assert picks.team is not None
    assert picks.team.count == picks.team.total
    assert picks.team_gain == 0.0
    bans = next(r for r in rows if r.kind == EvalKind.ban_in_list and r.phase == 1)
    assert bans.team is not None
    assert [h.step for h in result.by_step] == list(range(1, 21))
    assert all(h.hit.total > 0 for h in result.by_step)


def test_a_champion_the_player_picked_once_is_on_the_list(store: Open) -> None:
    world = World()
    play(world, *_pair(["OneOff", *A5[1:]], ["Gnar", *B5[1:]]), START)
    for i, picks in enumerate(
        (("MetaA", "MetaB"), ("MetaA", "MetaB"), ("MetaC", "MetaD"), ("MetaC", "MetaD")),
        start=1,
    ):
        blue = Side("gamma", [picks[0], *A5[1:]])
        red = Side("delta", [picks[1], *B5[1:]])
        play(world, blue, red, START + timedelta(days=i))
    scored_at = START + timedelta(days=5)
    play(world, *_pair(["OneOff", *A5[1:]]), scored_at)

    result = evaluate(store(world), start=scored_at)

    first_pick = next(hit for hit in result.by_step if hit.step == 7)
    assert first_pick.hit.count == 1


def test_evaluation_skips_games_with_unknown_seasons(store: Open) -> None:
    world = World()
    play(world, *_pair(), START, "LEC - Spring")

    result = evaluate(store(world), start=START)

    assert result.rows == []
    assert result.by_step == []


def test_ban_names_gone_scores_the_shown_list_when_league_list_is_short(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        Drafter,
        "ranked",
        lambda *_: [(1.0, "Shown")],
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
        drafter, Played(draft, {}, set(), {(1, "a"): set(), (1, "b"): set()}, 1, 2026), score
    )

    key = (2026, EvalKind.ban_names_gone, 1, Scope.all, 5)
    assert score.ours[key] == [0, 6]


def test_games_with_tied_start_times_are_scored_before_either_is_counted(
    store: Open, monkeypatch: pytest.MonkeyPatch
) -> None:
    world = World()
    play(world, *_pair(), START)
    play(world, Side("gamma", A5), Side("delta", B5), START)
    seen_games = []
    ranked = Drafter.ranked

    def observe_counts(
        drafter: Drafter, s: Situation, role: str | None = None
    ) -> list[tuple[float, str]]:
        if s.seq == 1:
            seen_games.append(drafter.c.games())
        return ranked(drafter, s, role)

    monkeypatch.setattr(Drafter, "ranked", observe_counts)

    evaluate(store(world), start=START)

    assert seen_games == [0, 0]


def test_role_first_counts_either_role_of_a_double_pick(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(Drafter, "ranked", lambda *_: [])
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
    score_game(drafter, Played(draft, {}, set(), {(1, "a"): set(), (1, "b"): set()}, 1, 1), score)
    hits = [v for k, v in score.ours.items() if k[1] == EvalKind.role_first]
    assert [sum(v[0] for v in hits), sum(v[1] for v in hits)] == [2, 10]


def test_role_first_ignores_a_pick_followed_by_a_ban(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(Drafter, "ranked", lambda *_: [])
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
    score_game(drafter, Played(draft, {}, set(), {(1, "a"): set(), (1, "b"): set()}, 1, 1), score)
    hits = [v for k, v in score.ours.items() if k[1] == EvalKind.role_first]
    assert sum(v[0] for v in hits) == 0


def test_scored_games_seat_each_player_by_the_role_they_drafted(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen_lineups = []

    def observe(_: Drafter, s: Situation, _role: str | None = None) -> list[tuple[float, str]]:
        seen_lineups.append(s.lineups)
        return []

    monkeypatch.setattr(Drafter, "ranked", observe)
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
        Played(draft, lineup, set(), {(1, "a"): set(), (1, "b"): set()}, 1, 2026),
        Score(),
    )

    seats = seen_lineups[0]
    assert {r: s.player for r, s in seats["a"].items()} == {"top": "a-top"}
    assert {r: s.player for r, s in seats["b"].items()} == {"top": "b-top"}


def test_report_gives_series_spans_and_hits_patch_by_patch(store: Open) -> None:
    world = World()
    for i in range(6):
        patch = "16.1" if i < 3 else "16.2" if i < 5 else "16.3"
        play(world, *_pair(), START + timedelta(days=i), patch=patch)
    report = Report()
    result = evaluate(store(world), start=START + timedelta(days=1), report=report)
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
    assert hits["16.3", EvalKind.pick_in_list, 1][1] == 6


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


def test_the_next_game_shortlist_is_scored_from_game_two_of_a_series(store: Open) -> None:
    world = _days(World(), 4, *_pair())
    late = START + timedelta(days=10)
    play(world, *_pair(), late, series="late")
    play(
        world,
        *_pair(["Camille", *A5[1:]], ["Gnar", *B5[1:]]),
        late + timedelta(hours=1),
        series="late",
        number=2,
    )
    result = evaluate(store(world), start=START + timedelta(days=10))
    row = next(r for r in result.rows if r.kind == EvalKind.next_game_in_list)
    assert row.key == CheckKey.next_game
    assert (row.phase, row.shown) == (None, 10)
    assert row.hit.total == 10
    assert row.league is not None
    assert row.league.total == 10


def test_instead_is_scored_when_a_pool_champion_of_the_player_is_gone(store: Open) -> None:
    world = _days(World(), 4, *_pair())
    late = START + timedelta(days=10)
    play(world, *_pair(), late, series="late")
    play(world, *_pair(["Camille", *A5[1:]]), late + timedelta(hours=1), series="late", number=2)
    result = evaluate(store(world), start=START + timedelta(days=10))
    row = next(r for r in result.rows if r.kind == EvalKind.instead_in_list)
    assert row.key == CheckKey.instead
    assert (row.phase, row.shown) == (None, 3)
    assert 0 < row.hit.total <= 10
    assert row.league is not None


def test_a_lane_flag_is_scored_against_who_led_the_lane_at_15(store: Open) -> None:
    ahead = (
        Side("alpha", A5, stats={"top": {"gold_15": 9000.0}}),
        Side("beta", B5, stats={"top": {"gold_15": 6000.0}}),
    )
    behind = (
        Side("alpha", A5, stats={"top": {"gold_15": 6000.0}}),
        Side("beta", B5, stats={"top": {"gold_15": 9000.0}}),
    )
    world = _days(World(), 12, *ahead)
    for day, sides in ((20, ahead), (21, behind)):
        play(world, *sides, START + timedelta(days=day))
    result = evaluate(store(world), start=START + timedelta(days=20))
    note = next(t for t in result.tests if t.key == CheckKey.lane_flag)
    led = note.hit
    assert led is not None
    assert (led.count, led.total) == (1, 2)
    assert note.evidence == Evidence.untested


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


def test_the_win_estimate_is_called_walk_forward_and_binned(store: Open) -> None:
    db = World()
    for i in range(40):
        blue, red = ("a", "b") if i % 2 else ("b", "a")
        winner = "blue" if i % 2 else "red"
        db.game(Side(blue, list("ABCDE")), Side(red, list("FGHIJ")), winner=winner)
    note = WinEstimate().note(store(db))
    assert note.key == CheckKey.win_estimate
    assert note.hit is not None
    assert note.hit.total == 40 - READY
    assert note.hit.count == note.hit.total
    assert sum(b.rate.total for b in note.bands) == 2 * (40 - READY)
    assert note.score is not None
    assert note.baseline is not None
    assert note.score < note.baseline
    assert note.evidence == Evidence.estimated


def test_win_estimate_is_untested_when_called_games_have_no_season(store: Open) -> None:
    db = World()
    for _ in range(20):
        db.game(Side("a", list("ABCDE")), Side("b", list("FGHIJ")))
        db.games[-1]["season"] = None

    note = WinEstimate().note(store(db))

    assert (note.key, note.evidence) == (CheckKey.win_estimate, Evidence.untested)


def test_draft_gaps_do_not_share_champion_results_at_the_same_start_time() -> None:
    rows = [
        {
            "started_at": START + timedelta(days=i),
            "game": i,
            "detail": True,
            "series": i,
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
            "detail": True,
            "series": game,
            "season": 2026,
            "blue": "a",
            "red": "b",
            "winner": "a",
        }
        for game in (101, 102)
    )
    drafts = {row["game"]: {"a": ["Aatrox"]} for row in rows}

    gaps = {called.game: gap for called, gap in _draft_gaps(rows, drafts)}

    assert gaps[101] == gaps[102]


def test_the_draft_term_is_untested_with_one_season_to_score_and_none_to_fit(store: Open) -> None:
    db = World()
    for _ in range(30):
        db.game(Side("a", list("ABCDE")), Side("b", list("FGHIJ")), winner="blue")
    note = WinDraft().note(store(db))
    assert (note.key, note.evidence) == (CheckKey.win_draft, Evidence.untested)


def test_the_draft_brier_reports_scored_games_and_series(store: Open) -> None:
    db = World()
    for season in (2025, 2026):
        for i in range(12):
            db.game(
                Side("a", list("ABCDE")),
                Side("b", list("FGHIJ")),
                season=season,
                series=f"{season}-{i}",
            )

    note = WinDraft().note(store(db))

    assert note.games == 12
    assert note.clusters == 12


def test_the_ban_impact_line_counts_pool_champions_banned_and_open(store: Open) -> None:
    db = World()
    for _ in range(2):
        db.game(Side("a", list("ABCDE")), Side("b", list("FGHIJ")))
    db.game(Side("a", list("ABCDE"), bans=["F"]), Side("b", list("FGHIJ")))
    note = BanImpact().note(store(db))
    assert note.key == CheckKey.ban_impact
    assert note.hit is not None
    assert note.league is not None
    assert (note.hit.count, note.hit.total) == (0, 1)
    assert note.league.total == 9
    assert note.evidence == Evidence.untested


def test_the_shrink_test_needs_a_season_to_choose_on_and_one_to_score(store: Open) -> None:
    one = World()
    for _ in range(12):
        one.game(Side("a", list("ABCDE")), Side("b", list("FGHIJ")))
    note = Shrink().note(store(one))
    assert (note.key, note.evidence) == (CheckKey.champion_shrink, Evidence.untested)
    two = World()
    for season in (2025, 2026):
        for _ in range(12):
            two.game(Side("a", list("ABCDE")), Side("b", list("FGHIJ")), season=season)
    note = Shrink().note(store(two))
    assert (note.statistic, note.season) == (TestStatistic.brier_gain, 2026)
    assert note.baseline is not None
    assert note.score is not None
    assert note.games
    assert note.clusters


def test_shrink_scores_both_teams_before_updating_game_history() -> None:
    games = [
        [
            TeamGame(
                game=i,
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
                locked=frozenset(),
                series=i,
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


def test_only_the_calls_with_learned_weights_or_a_timeline_skip_other_games() -> None:
    assert {name for name, study in evaluation.STUDIES.items() if study.hackathon_only} == {
        "draft",
        "win_estimate",
        "win_draft",
        "shrink",
        "after_win_red",
        "maps_wards",
    }
