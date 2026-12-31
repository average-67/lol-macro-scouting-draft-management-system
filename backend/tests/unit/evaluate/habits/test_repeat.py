from lol_draft.core.numbers.evidence import Evidence
from lol_draft.evaluate.habits.repeat import (
    MIN_EARLIER,
    MIN_SHOWN,
    Claim,
    RepeatRow,
    _share_of_bans,
    lines,
    number,
    repeat_rows,
    served_tests,
)
from lol_draft.evaluate.markdown import repeats
from lol_draft.schemas.enums import CheckKey, Unit

DRAGON = Claim(
    "dragon_share",
    "test",
    "points of share",
    lambda r: number(r, "dragon_share"),
    lines("dragon_share", 0, gate=0.1),
)
GAMES = 2 * MIN_EARLIER


def _rows(team: str, early: float, late: float, n: int = GAMES, league: str = "L") -> list[dict]:
    return [
        {
            "team": team,
            "game": f"{team}-{i}",
            "series": f"{team}-s{i // 2}",
            "started_at": i,
            "league": league,
            "event": "S",
            "side": "blue" if i % 2 else "red",
            "win": i % 2 == 0,
            "dragon_share": early if i < n // 2 else late,
        }
        for i in range(n)
    ]


def _league(early: float, late: float, teams: int = 12) -> list[dict]:
    return [r for t in range(teams) for r in _rows(f"t{t}", early, late)]


def test_a_habit_that_continues_shows_a_positive_effect_over_the_league() -> None:
    rows = _league(0.5, 0.5) + _rows("dragons", 0.9, 0.9)
    out = repeat_rows(rows, DRAGON)
    assert out.teams == (1, 13)
    assert out.games == MIN_EARLIER
    assert out.effect is not None
    assert out.effect > 0.3


def test_a_habit_that_stops_shows_no_effect() -> None:
    rows = _league(0.5, 0.5) + _rows("flash", 0.9, 0.5)
    assert repeat_rows(rows, DRAGON).effect == 0


def test_the_flag_reads_the_earlier_half_only() -> None:
    rows = _league(0.5, 0.5) + _rows("late", 0.5, 0.99)
    out = repeat_rows(rows, DRAGON)
    assert out.teams[0] == 0
    assert out.games == 0


def test_a_habit_below_the_league_counts_in_its_own_direction() -> None:
    rows = _league(0.5, 0.5) + _rows("low", 0.1, 0.1)
    out = repeat_rows(rows, DRAGON)
    assert out.effect is not None
    assert out.effect > 0.3


def test_markdown_gives_every_count() -> None:
    text = repeats([repeat_rows(_league(0.5, 0.5) + _rows("d", 0.9, 0.9), DRAGON)])
    assert "dragon_share" in text
    assert "1/13 teams" in text
    assert f"{MIN_EARLIER} teamgames" in text


def test_the_baseline_is_the_teams_own_league() -> None:
    lck = [r for t in range(12) for r in _rows(f"k{t}", 0.3, 0.3, league="LCK")]
    lec = [r for t in range(12) for r in _rows(f"e{t}", 0.7, 0.7, league="LEC")]
    out = repeat_rows(lck + lec + _rows("star", 0.6, 0.6, league="LCK"), DRAGON)
    assert out.effect is not None
    assert round(out.effect, 3) == 0.3


def test_the_baseline_leaves_out_every_entity_of_the_flagged_team() -> None:
    by_player = Claim(
        "dragon_share",
        "test",
        "points of share",
        lambda r: number(r, "dragon_share"),
        lines("dragon_share", 0, gate=0.1),
        entity=lambda r: (r["team"], r["started_at"] % 2),
    )
    league = [r for t in range(12) for r in _rows(f"t{t}", 0.5, 0.5, n=4 * MIN_EARLIER)]
    out = repeat_rows(league + _rows("star", 0.9, 0.9, n=4 * MIN_EARLIER), by_player)
    assert out.effect is not None
    assert round(out.effect, 3) == 0.4


def _outer(games: int, span: tuple[float, float] | None) -> RepeatRow:
    return RepeatRow(
        "outer_plates",
        "says",
        "plates per game",
        (3, 20),
        "teams",
        games,
        40,
        0.1,
        span,
        0.1,
        span,
        1.0,
        Unit.teamgames,
    )


def test_a_served_claim_repeats_only_when_the_adjusted_interval_is_above_zero() -> None:
    held, crossing, few = (
        served_tests([_outer(500, (0.05, 0.2))]),
        served_tests([_outer(500, (-0.02, 0.2))]),
        served_tests([_outer(MIN_SHOWN - 1, (0.05, 0.2))]),
    )
    assert [t.evidence for t in (*held, *crossing, *few)] == [
        Evidence.repeats,
        Evidence.history,
        Evidence.untested,
    ]
    assert held[0].key == CheckKey.macro_outer_plates
    assert held[0].hit is not None
    assert held[0].hit.count == 3
    assert held[0].low == 0.05


def test_the_proven_ban_share_of_a_team_game_is_none_without_bans() -> None:
    proven = {(1, "t"): (1, 4)}
    assert _share_of_bans(proven, {"game": 1, "team": "t"}) == 0.25
    assert _share_of_bans(proven, {"game": 1, "team": "u"}) is None


def test_the_control_ward_purchase_claim_that_repeats_is_a_tendency() -> None:
    def wards(span: tuple[float, float]) -> RepeatRow:
        return RepeatRow(
            "control_wards",
            "says",
            "share",
            (3, 20),
            "teams",
            500,
            40,
            0.1,
            span,
            0.1,
            span,
            1.0,
            Unit.teamgames,
        )

    [held] = served_tests([wards((0.05, 0.2))])
    [crossing] = served_tests([wards((-0.02, 0.2))])
    assert (held.key, held.evidence) == (CheckKey.macro_control_wards, Evidence.repeats)
    assert crossing.evidence == Evidence.history
