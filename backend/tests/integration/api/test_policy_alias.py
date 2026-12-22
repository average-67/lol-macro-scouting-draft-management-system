import pytest

from lol_draft.api.policy import RequestPolicy
from lol_draft.core.errors import NotFound
from lol_draft.core.rules import EXPORT_VERSION
from lol_draft.dao import app_schema
from lol_draft.dao.build_store import write
from lol_draft.dao.catalog import Catalog
from lol_draft.dao.engine import connect
from lol_draft.schemas.enums import ErrorCode


@pytest.fixture(scope="module")
def policy(tmp_path_factory: pytest.TempPathFactory) -> RequestPolicy:
    out = tmp_path_factory.mktemp("alias") / "app.duckdb"
    teams = [
        {
            "slug": "c9",
            "name": "C9",
            "season": 2026,
            "events": [],
            "played": 22,
            "competition": "",
            "all_games": 22,
            "series": 9,
            "series_won": 5,
        }
    ]
    windows = [{"team": "c9", "window": w, "games": 22} for w in ("2026", "patches-16.17-16.17")]
    aliases = [{"team": "c9", "alias": "2026~patches-16.17-16.17", "window": "patches-16.17-16.17"}]
    manifest = [{"key": "version", "value": EXPORT_VERSION}]
    tables = {
        "catalog_teams": teams,
        "catalog_windows": windows,
        "window_aliases": aliases,
        "manifest": manifest,
    }
    write(tables, out, app_schema.metadata)
    return RequestPolicy(Catalog(connect(out, read_only=True)))


def test_an_alias_key_reads_the_answer_of_its_window(policy: RequestPolicy) -> None:
    got = policy.filters("c9", "2026~patches-16.17-16.17", None)

    assert got.window == "patches-16.17-16.17"


def test_a_served_key_is_kept(policy: RequestPolicy) -> None:
    assert policy.filters("c9", "2026", None).window == "2026"


def test_a_key_that_is_neither_served_nor_an_alias_is_unknown(policy: RequestPolicy) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("c9", "2026~patches-16.1-16.2", None)
    assert e.value.code == ErrorCode.window_not_found
