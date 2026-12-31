import pytest

from lol_draft.api.policy import RequestPolicy
from lol_draft.core.errors import InvalidInput, NotFound
from lol_draft.schemas.enums import ErrorCode
from support.catalog import StubCatalog

GAMES = {
    "c9": {
        "all": 9,
        "2025": 4,
        "2026": 5,
        "lec-2026-spring": 5,
        "empty": 0,
        "patches-16.1-16.2": 5,
        "2026~patches-16.1-16.1": 3,
        "lec-2026-spring~patches-16.1-16.2": 3,
    },
    "fnc": {"all": 5, "2026": 5},
    "tl": {"all": 3, "2024": 3},
}


@pytest.fixture(scope="module")
def policy() -> RequestPolicy:
    return RequestPolicy(StubCatalog(GAMES))


def test_default_window_is_the_latest_season(policy: RequestPolicy) -> None:
    assert policy.filters("c9", None, None).window == "2026"
    assert policy.filters("tl", None, None).window == "2024"


def test_draft_default_window_is_the_meta_window(policy: RequestPolicy) -> None:
    assert policy.filters("c9", None, None, meta=True).window == "patches-16.1-16.2"
    assert policy.filters("tl", None, None, meta=True).window == "2024"


def test_draft_default_falls_back_to_the_season_when_the_opponent_lacks_the_meta_window(
    policy: RequestPolicy,
) -> None:
    assert policy.filters("c9", None, "fnc", meta=True).window == "2026"


def test_window_given_is_kept(policy: RequestPolicy) -> None:
    f = policy.filters("c9", "2026", "fnc")
    assert (f.team, f.window, f.opponent) == ("c9", "2026", "fnc")


def test_unknown_team(policy: RequestPolicy) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("zzz", None, None)
    assert e.value.code == ErrorCode.team_not_found


def test_unknown_opponent(policy: RequestPolicy) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("c9", None, "zzz")
    assert (e.value.code, e.value.params) == (ErrorCode.team_not_found, {"team": "zzz"})


def test_unknown_window(policy: RequestPolicy) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("c9", "nope", None)
    assert e.value.code == ErrorCode.window_not_found


def test_no_games_in_window(policy: RequestPolicy) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("c9", "empty", None)
    assert e.value.code == ErrorCode.no_games_in_window


def test_opponent_is_team(policy: RequestPolicy) -> None:
    with pytest.raises(InvalidInput) as e:
        policy.filters("c9", None, "c9")
    assert e.value.code == ErrorCode.same_team
    assert e.value.params == {"team": "c9"}


def test_opponent_outside_the_window(policy: RequestPolicy) -> None:
    with pytest.raises(InvalidInput) as e:
        policy.filters("c9", "2025", "fnc")
    assert e.value.code == ErrorCode.invalid_opponent


def test_opponent_outside_the_default_window(policy: RequestPolicy) -> None:
    with pytest.raises(InvalidInput) as e:
        policy.filters("c9", None, "tl")
    assert e.value.code == ErrorCode.invalid_opponent


def test_matchup_has_a_string_opponent(policy: RequestPolicy) -> None:
    assert policy.matchup("c9", "fnc").opponent == "fnc"


def test_a_range_inside_a_season_or_event_is_a_window(policy: RequestPolicy) -> None:
    assert policy.filters("c9", "2026~patches-16.1-16.1", None).window == "2026~patches-16.1-16.1"
    got = policy.filters("c9", "lec-2026-spring~patches-16.1-16.2", None)
    assert got.window == "lec-2026-spring~patches-16.1-16.2"


def test_a_range_that_is_not_served_is_an_unknown_window(policy: RequestPolicy) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("c9", "2026~patches-16.5-16.9", None)
    assert (e.value.code, e.value.params) == (
        ErrorCode.window_not_found,
        {"window": "2026~patches-16.5-16.9"},
    )


@pytest.mark.parametrize(
    ("meta", "expected"), [("patches-16.3-16.3", "patches-16.3-16.3"), (None, "2026")]
)
def test_the_draft_default_is_the_meta_window_the_filters_name(
    meta: str | None, expected: str
) -> None:
    windows = {"c9": dict.fromkeys(("2026", "patches-16.1-16.2", "patches-16.3-16.3"), 12)}
    catalog = StubCatalog(windows, meta={"c9": meta})

    got = RequestPolicy(catalog).filters("c9", None, None, meta=True)

    assert got.window == expected


@pytest.mark.parametrize(
    ("window", "opponent", "reason", "used"),
    [
        ("2025", "fnc", "no_games_in_window", "2025"),
        (None, "tl", "no_games_in_window", "2026"),
    ],
)
def test_a_refused_opponent_names_the_window_and_why(
    policy: RequestPolicy, window: str | None, opponent: str, reason: str, used: str
) -> None:
    with pytest.raises(InvalidInput) as e:
        policy.filters("c9", window, opponent)
    assert e.value.params == {"team": opponent, "window": used, "reason": reason}


def test_the_season_fallback_carries_its_own_games(policy: RequestPolicy) -> None:
    f = policy.filters("c9", None, "fnc", meta=True)
    assert (f.window, f.games) == ("2026", 5)
    assert policy.filters("c9", None, None, meta=True).games == 5
