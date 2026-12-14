import pytest

from lol_draft.api.policy import RequestPolicy
from lol_draft.core.errors import InvalidInput, NotFound
from lol_draft.core.rules import EXPORT_VERSION
from lol_draft.dao import app_schema
from lol_draft.dao.build_store import write
from lol_draft.dao.catalog import Catalog
from lol_draft.dao.engine import connect
from lol_draft.schemas.enums import ErrorCode


@pytest.fixture(scope="module")
def policy(tmp_path_factory: pytest.TempPathFactory) -> RequestPolicy:
    out = tmp_path_factory.mktemp("policy-last") / "app.duckdb"
    teams = [
        {"slug": t, "name": t.upper(), "season": 2026, "events": [], "played": 10}
        for t in ("c9", "fnc")
    ]
    windows = [
        {"team": t, "window": w, "games": 10} for t in ("c9", "fnc") for w in ("all", "last-10")
    ]
    manifest = [{"key": "version", "value": EXPORT_VERSION}]
    write(
        {"catalog_teams": teams, "catalog_windows": windows, "manifest": manifest},
        out,
        app_schema.metadata,
    )
    return RequestPolicy(Catalog(connect(out, read_only=True)))


def test_last_10_is_accepted_without_an_opponent(policy: RequestPolicy) -> None:
    assert policy.filters("c9", "last-10", None).window == "last-10"


def test_last_10_with_an_opponent_is_invalid(policy: RequestPolicy) -> None:
    with pytest.raises(InvalidInput) as e:
        policy.filters("c9", "last-10", "fnc")
    assert (e.value.code, e.value.params) == (
        ErrorCode.invalid_opponent,
        {"team": "fnc", "window": "last-10", "reason": "last_window"},
    )


def test_last_n_not_in_team_windows_is_not_found(policy: RequestPolicy) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("c9", "last-5", None)
    assert (e.value.code, e.value.params) == (
        ErrorCode.window_not_found,
        {"window": "last-5"},
    )
