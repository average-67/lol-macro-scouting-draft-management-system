from typing import TYPE_CHECKING, Annotated, Any, NamedTuple

from fastapi import Depends, Path, Query, Request

from lol_draft.api.policy import Filters, Matchup, RequestPolicy
from lol_draft.core.errors import InvalidInput
from lol_draft.core.part import Part
from lol_draft.dao.answers import AnswerDao
from lol_draft.dao.catalog import Catalog
from lol_draft.dao.counters import CounterDao
from lol_draft.schemas.enums import ErrorCode, GameResult, Role, Side
from lol_draft.schemas.errors import ErrorOut

if TYPE_CHECKING:
    from fastapi.dependencies.models import Dependant

TEAM = "Team name slug from /api/teams, e.g. example-esports. Unknown: 404."
# Free text is bounded: a bad value gives 422, never a long echo or a database error.
TeamPath = Annotated[str, Path(max_length=40, description=TEAM, examples=["example-esports"])]
Opponent = Annotated[
    str,
    Query(
        max_length=40,
        description="The other team's name slug from /api/teams. Unknown: 404; the team itself: "
        "422 (`same_team`); a team without games in the window: 422 (`invalid_opponent`). The "
        "teams that answer are `opponents` in /api/teams/{team}/filters.",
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
        "team route but objectives, economy and the maps the `meta` window of "
        "/api/teams/{team}/filters when the team (and the opponent) has it, else the team's "
        "latest season; those three, which need in-game detail, default to `all`. The answer's "
        "`window` names the one used. Unknown: 404. The same parameter as the VALORANT app.",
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


# Game filters (window, opponent, game_number, side, patch, phase) narrow the games an answer
# counts; row filters (player, role, champion) narrow its rows. A route that cannot apply one of
# them says so instead of ignoring it.
FILTER_NAMES = frozenset(
    {
        "window",
        "opponent",
        "game_number",
        "side",
        "patch",
        "phase",
        "player",
        "role",
        "champion",
        "result",
        "league",
        "gone",
    }
)


def _query_names(dependant: Dependant) -> set[str]:
    names = {p.alias for p in dependant.query_params}
    return names.union(*(_query_names(d) for d in dependant.dependencies))


def only_applicable(request: Request) -> None:
    declared = _query_names(request.scope["route"].dependant)
    for name in sorted((FILTER_NAMES & request.query_params.keys()) - declared):
        raise InvalidInput(ErrorCode.invalid_request, field=name, reason="filter_not_applicable")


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


# the detail routes (objectives, economy, maps) default to every game in scope, not the meta
# window: recent patches are mostly result-only games, which have no in-game detail
def detail_filters(team: TeamPath, policy: Policy, window: WindowKey = None) -> Filters:
    return policy.filters(team, window or "all", None)


def matchup_filters(
    team: TeamPath, opponent: Opponent, policy: Policy, window: WindowKey = None
) -> Matchup:
    return policy.matchup(team, opponent, window, meta=True)


HistoryPatch = Annotated[
    str | None,
    Query(max_length=20, description='Only games on this patch, e.g. "16.14".', examples=["16.14"]),
]
HistoryChampion = Annotated[
    str | None,
    Query(
        max_length=40,
        description="Only games where this champion was picked or banned by either team.",
        examples=["Ahri"],
    ),
]
HistoryOpponent = Annotated[
    str | None,
    Query(
        max_length=40,
        description="Only series against this team, a slug from /api/teams. Unknown: 404; the "
        "team itself: 422 (`same_team`). With no games against it: an empty list.",
        examples=["sample-gaming"],
    ),
]


HistoryResult = Annotated[
    GameResult | None, Query(description="Only the team's games it won or lost.")
]


class HistoryCut(NamedTuple):
    opponent: str | None
    champion: str | None
    patch: str | None
    player: str | None = None
    side: Side | None = None
    result: GameResult | None = None


# the window defaults to every game: the meetings a coach looks for are not in the meta window
def history_filters(team: TeamPath, policy: Policy, window: WindowKey = None) -> Filters:
    return policy.filters(team, window or "all", None)


class HistoryWho(NamedTuple):
    champion: str | None
    player: str | None
    side: Side | None
    result: GameResult | None


def history_who(
    champion: HistoryChampion = None,
    player: PlayerName = None,
    side: SideOnly = None,
    result: HistoryResult = None,
) -> HistoryWho:
    return HistoryWho(champion, player, side, result)


def history_cut(
    team: TeamPath,
    policy: Policy,
    who: Annotated[HistoryWho, Depends(history_who)],
    opponent: HistoryOpponent = None,
    patch: HistoryPatch = None,
) -> HistoryCut:
    if opponent is not None:
        policy.pair(team, opponent)
    return HistoryCut(opponent, who.champion, patch, who.player, who.side, who.result)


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
Applicable = Depends(only_applicable)
TeamFilters = Annotated[Filters, Depends(team_filters)]
DetailFilters = Annotated[Filters, Depends(detail_filters)]
MatchupFilters = Annotated[Matchup, Depends(matchup_filters)]
HistoryFilters = Annotated[Filters, Depends(history_filters)]
HistoryCutFilter = Annotated[HistoryCut, Depends(history_cut)]
PartFilter = Annotated[Part, Depends(part)]
SidePartFilter = Annotated[Part, Depends(side_part)]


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
