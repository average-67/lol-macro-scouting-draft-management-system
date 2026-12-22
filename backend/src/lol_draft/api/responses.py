from typing import Any

from lol_draft.api.body import MAX_BODY_BYTES
from lol_draft.schemas.enums import ErrorCode
from lol_draft.schemas.errors import ErrorOut

# the params each code carries, as the docs show them; a code not listed carries none
EXAMPLE_PARAMS: dict[ErrorCode, dict[str, str | int]] = {
    ErrorCode.team_not_found: {"team": "team-slug"},
    ErrorCode.window_not_found: {"window": "2026"},
    ErrorCode.no_games_in_window: {"team": "team-slug", "window": "2026", "game_number": 5},
    ErrorCode.no_round_detail: {"team": "team-slug", "window": "2026", "feature": "objectives"},
    ErrorCode.champion_not_found: {"champion": "Ahri"},
    ErrorCode.league_not_found: {"league": "LEC"},
    ErrorCode.invalid_opponent: {
        "team": "team-slug",
        "window": "2026",
        "reason": "no_games_in_window",
    },
    ErrorCode.same_team: {"team": "team-slug"},
    ErrorCode.invalid_request: {"field": "team", "reason": "string_too_long"},
}


def problem(
    status: int,
    description: str,
    *examples: ErrorCode,
    example_params: dict[ErrorCode, dict[str, str | int]] | None = None,
) -> dict[int | str, dict[str, Any]]:
    shown = {
        c.value: {
            "value": {
                "code": c.value,
                "params": (example_params or {}).get(c, EXAMPLE_PARAMS.get(c, {})),
            }
        }
        for c in examples
    }
    return {
        status: {
            "model": ErrorOut,
            "description": description,
            "content": {"application/json": {"examples": shown}},
        }
    }


# The password gate and the rate limit cover every route; the cache and gzip change no body.
GATES: dict[int | str, dict[str, Any]] = (
    problem(
        401,
        "LOL_DRAFT_PASSWORD is set and HTTP Basic is missing or wrong",
        ErrorCode.unauthorized,
    )
    | problem(
        429,
        "more than the rate limit (1200 requests a minute by default) from one client",
        ErrorCode.rate_limited,
    )
    | problem(
        413,
        f"request body exceeds {MAX_BODY_BYTES} bytes",
        ErrorCode.invalid_request,
        example_params={ErrorCode.invalid_request: {"max_bytes": MAX_BODY_BYTES}},
    )
)
