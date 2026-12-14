from typing import Annotated, Any, NamedTuple

from fastapi import Depends, Path, Query, Request

from lol_draft.api.policy import Filters, Matchup, RequestPolicy
from lol_draft.core.errors import InvalidInput
from lol_draft.core.part import Part
from lol_draft.dao.answers import AnswerDao
from lol_draft.dao.catalog import Catalog
from lol_draft.dao.counters import CounterDao
from lol_draft.schemas.enums import ErrorCode, Role, Side
from lol_draft.schemas.errors import ErrorOut

TEAM = "Team name slug from /api/teams, e.g. example-esports. Unknown: 404."
# Free text is bounded: a bad value gives 422, never a long echo or a database error.
TeamPath = Annotated[str, Path(max_length=40, description=TEAM, examples=["example-esports"])]
Opponent = Annotated[
    str,
    Query(
        max_length=40,
        description="The other team's name slug from /api/teams. Unknown: 404; the team itself, "
        "a last-N window or a team without games in the window: 422 (`reason`). The teams "
        "that answer are `opponents` in /api/teams/{team}/filters.",
        examples=["sample-gaming"],
    ),
]
WindowKey = Annotated[
    str | None,
    Query(
        max_length=100,
        description='One window: "all", a season year, an event slug or a patch range, bare '
        '("patches-16.12-16.15") or inside a season or an event ("2026~patches-16.12-16.15"), '
        "from `windows` and the available `ranges` in /api/teams/{team}/filters. None: on every "
        "team route the `meta` window of /api/teams/{team}/filters when the team (and the "
        "opponent) has it, else the team's latest season; the answer's `window` names the one "
        "used. Unknown: 404. The same parameter as the VALORANT app.",
        examples=["2026"],
    ),
]
GameNumber = Annotated[
    int | None,
    Query(
        ge=1, le=5, description="Only this game of the series, 1-5; not with side.", examples=[1]
    ),
]
PlayerName = Annotated[
    str | None,
    Query(
        max_length=40,
        description="Only this player's rows, a `players` value of /filters; one not played: "
        "empty lists, not an error.",
    ),
]
RoleCut = Annotated[
    Role | None,
    Query(description="Only this role's rows, a `roles` value of /filters."),
]
ChampionName = Annotated[
    str | None,
    Query(
        max_length=40,
        description="Only the pool rows on this champion; players without it are left out.",
    ),
]
SideOnly = Annotated[Side | None, Query(description="Only the team's games on this side.")]
SideFilter = Annotated[
    Side | None, Query(description="Only the team's games on this side; not with game_number.")
]


def get_catalog(request: Request) -> Catalog:
    return request.app.state.catalog


def get_policy(request: Request) -> RequestPolicy:
    return RequestPolicy(get_catalog(request))


def get_answers(request: Request) -> AnswerDao:
    return request.app.state.answers


def get_counters(request: Request) -> CounterDao:
    return request.app.state.counters


Policy = Annotated[RequestPolicy, Depends(get_policy)]
Counters = Annotated[CounterDao, Depends(get_counters)]
Answers = Annotated[AnswerDao, Depends(get_answers)]
CatalogDep = Annotated[Catalog, Depends(get_catalog)]


def team_filters(team: TeamPath, policy: Policy, window: WindowKey = None) -> Filters:
    return policy.filters(team, window, None, meta=True)


def matchup_filters(
    team: TeamPath, opponent: Opponent, policy: Policy, window: WindowKey = None
) -> Matchup:
    return policy.matchup(team, opponent, window, meta=True)


def part(game_number: GameNumber = None, side: SideFilter = None) -> Part:
    if game_number is not None and side is not None:
        raise InvalidInput(ErrorCode.invalid_request, reason="game_number_and_side")
    return Part(game_number, side)


class RowCut(NamedTuple):
    player: str | None
    role: Role | None
    champion: str | None


def row_cut(
    player: PlayerName = None, role: RoleCut = None, champion: ChampionName = None
) -> RowCut:
    return RowCut(player, role, champion)


def role_cut(player: PlayerName = None, role: RoleCut = None) -> RowCut:
    return RowCut(player, role, None)


def side_part(side: SideOnly = None) -> Part:
    return Part(side=side)


RowCutFilter = Annotated[RowCut, Depends(row_cut)]
RoleCutFilter = Annotated[RowCut, Depends(role_cut)]
TeamFilters = Annotated[Filters, Depends(team_filters)]
MatchupFilters = Annotated[Matchup, Depends(matchup_filters)]
PartFilter = Annotated[Part, Depends(part)]
SidePartFilter = Annotated[Part, Depends(side_part)]


EXAMPLE_PARAMS: dict[ErrorCode, dict[str, str | int]] = {
    ErrorCode.team_not_found: {"team": "team-slug"},
    ErrorCode.window_not_found: {"window": "2026"},
    ErrorCode.no_games_in_window: {"team": "team-slug", "window": "2026", "game_number": 5},
    ErrorCode.below_privacy_floor: {
        "team": "team-slug",
        "window": "2026",
        "feature": "players",
        "side": "red",
    },
    ErrorCode.champion_not_found: {"champion": "Ahri"},
    ErrorCode.invalid_opponent: {
        "team": "team-slug",
        "window": "2026",
        "reason": "no_games_in_window",
    },
    ErrorCode.invalid_request: {"field": "team", "reason": "string_too_long"},
}


def problem(status: int, description: str, *examples: ErrorCode) -> dict[int | str, dict[str, Any]]:
    shown = {
        c.value: {"value": {"code": c.value, "params": EXAMPLE_PARAMS.get(c, {})}} for c in examples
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
        "more than the rate limit (300 requests a minute by default) from one client",
        ErrorCode.rate_limited,
    )
    | {
        413: {
            "model": ErrorOut,
            "description": "request body exceeds 65536 bytes",
            "content": {
                "application/json": {
                    "examples": {
                        ErrorCode.invalid_request.value: {
                            "value": {
                                "code": ErrorCode.invalid_request.value,
                                "params": {"max_bytes": 65_536},
                            }
                        }
                    }
                }
            },
        }
    }
)
