import json

from lol_draft.api.deps import part
from lol_draft.api.responses import GATES, TOO_LARGE, problem
from lol_draft.core.numbers.part import Part
from lol_draft.core.settings import CONTRACT
from lol_draft.schemas.enums import ErrorCode, Side


def test_a_part_is_a_game_a_side_or_both() -> None:
    assert part(1, Side.blue) == Part(game_number=1, side=Side.blue)
    assert part(2, None) == Part(game_number=2)
    assert part(None, Side.red) == Part(side=Side.red)


def test_error_examples_show_the_params_a_code_carries() -> None:
    shown = problem(404, "x", ErrorCode.team_not_found, ErrorCode.not_found)[404]["content"]
    examples = shown["application/json"]["examples"]
    assert examples["team_not_found"]["value"]["params"] == {"team": "team-slug"}
    assert examples["not_found"]["value"]["params"] == {}


def test_the_gate_is_429_and_only_a_body_can_be_too_large() -> None:
    assert set(GATES) == {429}
    spec = json.loads(CONTRACT.read_text())["paths"]
    for path, methods in spec.items():
        for method, operation in methods.items():
            assert ("413" in operation["responses"]) == (method == "post"), path
    assert TOO_LARGE[413]["content"]["application/json"]["examples"]["invalid_request"][
        "value"
    ] == {
        "code": "invalid_request",
        "params": {"max_bytes": 65_536},
    }
