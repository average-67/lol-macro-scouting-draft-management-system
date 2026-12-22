import pytest

from lol_draft.api.deps import part
from lol_draft.api.responses import GATES, problem
from lol_draft.core.errors import ApiError
from lol_draft.schemas.enums import ErrorCode, Side


def test_one_filter_at_a_time() -> None:
    with pytest.raises(ApiError) as refused:
        part(1, Side.blue)
    assert (refused.value.status, refused.value.code) == (422, "invalid_request")
    assert part(2, None).key == "game:2"
    assert part(None, Side.red).key == "side:red"


def test_error_examples_show_the_params_a_code_carries() -> None:
    shown = problem(404, "x", ErrorCode.team_not_found, ErrorCode.not_found)[404]["content"]
    examples = shown["application/json"]["examples"]
    assert examples["team_not_found"]["value"]["params"] == {"team": "team-slug"}
    assert examples["not_found"]["value"]["params"] == {}


def test_the_gates_are_401_413_and_429() -> None:
    assert set(GATES) == {401, 413, 429}
    assert GATES[413]["content"]["application/json"]["examples"]["invalid_request"]["value"] == {
        "code": "invalid_request",
        "params": {"max_bytes": 65_536},
    }
