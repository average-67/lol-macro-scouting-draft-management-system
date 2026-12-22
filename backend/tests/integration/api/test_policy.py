from pathlib import Path

import pytest

import lol_draft
from lol_draft.api.policy import RequestPolicy
from lol_draft.core.errors import InvalidInput, NotFound
from lol_draft.core.rules import EXPORT_VERSION
from lol_draft.core.settings import Settings
from lol_draft.dao import app_schema
from lol_draft.dao.build_store import write
from lol_draft.dao.catalog import Catalog
from lol_draft.dao.engine import connect
from lol_draft.schemas.enums import ErrorCode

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
    "g2": {"all": 3, "2024": 3},
}


@pytest.fixture(scope="module")
def policy(tmp_path_factory: pytest.TempPathFactory) -> RequestPolicy:
    out = tmp_path_factory.mktemp("policy") / "app.duckdb"
    teams = [
        {
            "slug": t,
            "name": t.upper(),
            "season": 2026,
            "events": [],
            "played": ws["all"],
            "competition": "",
            "all_games": ws["all"],
            "series": 0,
            "series_won": 0,
        }
        for t, ws in GAMES.items()
    ]
    windows = [
        {"team": t, "window": k, "games": n} for t, ws in GAMES.items() for k, n in ws.items()
    ]
    manifest = [{"key": "version", "value": EXPORT_VERSION}]
    write(
        {"catalog_teams": teams, "catalog_windows": windows, "manifest": manifest},
        out,
        app_schema.metadata,
    )
    return RequestPolicy(Catalog(connect(out, read_only=True)))


def test_default_window_is_the_latest_season(policy: RequestPolicy) -> None:
    assert policy.filters("c9", None, None).window == "2026"
    assert policy.filters("g2", None, None).window == "2024"


def test_draft_default_window_is_the_meta_window(policy: RequestPolicy) -> None:
    assert policy.filters("c9", None, None, meta=True).window == "patches-16.1-16.2"
    assert policy.filters("g2", None, None, meta=True).window == "2024"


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
        policy.filters("c9", None, "g2")
    assert e.value.code == ErrorCode.invalid_opponent


def test_matchup_has_a_string_opponent(policy: RequestPolicy) -> None:
    assert policy.matchup("c9", "fnc").opponent == "fnc"


def test_settings_only_place_reading_env() -> None:
    src = Path(lol_draft.__file__).parent
    reads = ("os.environ", "os.getenv")
    hits = [
        p
        for p in src.rglob("*.py")
        if p.name != "settings.py" and any(r in p.read_text() for r in reads)
    ]
    assert hits == []


def test_settings_read_the_prefixed_variables(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LOL_DRAFT_PASSWORD", "pw")
    monkeypatch.setenv("LOL_DRAFT_CLIENT_IP_HEADER", "X-Real-IP")
    monkeypatch.setenv("LOL_DRAFT_CORS_ORIGINS", "https://a.example, https://b.example")
    monkeypatch.setenv("LOL_DRAFT_RATE_LIMIT", "7")
    s = Settings.from_env()
    assert (s.password, s.cors_origins, s.rate_limit) == (
        "pw",
        ("https://a.example", "https://b.example"),
        7,
    )
    assert s.client_ip_header == "x-real-ip"
    monkeypatch.delenv("LOL_DRAFT_CLIENT_IP_HEADER")
    assert Settings.from_env().client_ip_header is None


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


# the draft default is the meta window of the filters, not any bare range
def test_the_draft_default_is_the_meta_window_the_filters_name(tmp_path: Path) -> None:
    windows = [
        {"team": "c9", "window": w, "games": 12}
        for w in ("2026", "patches-16.1-16.2", "patches-16.3-16.3")
    ]
    filters = [{"feature": "filters", "team": "c9", "window": "", "opponent": "", "slice": ""}]
    body = {"seasons": [], "events": [], "patches": [], "windows": [], "unavailable": []}
    for meta in (
        {"value": "patches-16.3-16.3", "played": 12, "kind": "meta", "first": None, "last": None},
        None,
    ):
        out = tmp_path / f"{meta is None}.duckdb"
        teams = [
            {
                "slug": "c9",
                "name": "C9",
                "season": 2026,
                "events": [],
                "played": 12,
                "competition": "",
                "all_games": 12,
                "series": 0,
                "series_won": 0,
            }
        ]
        manifest = [{"key": "version", "value": EXPORT_VERSION}]
        answers = [{**filters[0], "payload": {**body, "meta": meta}}]
        write(
            {
                "catalog_teams": teams,
                "catalog_windows": windows,
                "manifest": manifest,
                "answers": answers,
            },
            out,
            app_schema.metadata,
        )
        got = RequestPolicy(Catalog(connect(out, read_only=True))).filters(
            "c9", None, None, meta=True
        )
        assert got.window == ("patches-16.3-16.3" if meta else "2026")


@pytest.mark.parametrize(
    ("window", "opponent", "reason", "used"),
    [
        ("2025", "fnc", "no_games_in_window", "2025"),
        (None, "g2", "no_games_in_window", "2026"),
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
