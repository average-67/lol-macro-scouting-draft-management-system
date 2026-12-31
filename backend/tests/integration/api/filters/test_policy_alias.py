import pytest

from lol_draft.api.policy import RequestPolicy
from lol_draft.core.errors import NotFound
from lol_draft.schemas.enums import ErrorCode
from support.catalog import StubCatalog


@pytest.fixture(scope="module")
def policy() -> RequestPolicy:
    windows = {"c9": {"2026": 22, "patches-16.17-16.17": 22}}
    also = {"patches-16.17-16.17": ["2026~patches-16.17-16.17"]}
    return RequestPolicy(StubCatalog(windows, also=also))


def test_an_alias_key_reads_the_answer_of_its_window(policy: RequestPolicy) -> None:
    got = policy.filters("c9", "2026~patches-16.17-16.17", None)

    assert got.window == "patches-16.17-16.17"


def test_a_served_key_is_kept(policy: RequestPolicy) -> None:
    assert policy.filters("c9", "2026", None).window == "2026"


def test_a_key_that_is_neither_served_nor_an_alias_is_unknown(policy: RequestPolicy) -> None:
    with pytest.raises(NotFound) as e:
        policy.filters("c9", "2026~patches-16.1-16.2", None)
    assert e.value.code == ErrorCode.window_not_found
