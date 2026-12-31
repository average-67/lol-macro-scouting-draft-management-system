from fastapi import APIRouter

from lol_draft.api.deps import Applicable, Data, Policy
from lol_draft.api.params import Team, WindowKey
from lol_draft.api.responses import problem
from lol_draft.core.errors import NotFound
from lol_draft.schemas.catalog import (
    ChampionEntry,
    FiltersOut,
    HealthOut,
    PlannedMatch,
    PlayerPlacesOut,
    TeamEntry,
)
from lol_draft.schemas.checks.accuracy import AccuracyOut
from lol_draft.schemas.enums import ErrorCode

NO_DATA = problem(404, "no evaluation was saved yet", ErrorCode.not_found)


def router() -> APIRouter:
    r = APIRouter(prefix="/api", tags=["data"])

    @r.get(
        "/health",
        summary="Check that the data is loaded",
        description="Decision: which data the answers rest on, and up to which event.\n\n"
        "Whether the database holds games, how many games and teams, and the data cut (the "
        "event of the latest game). Every other answer counts the games up to the data cut.",
        response_description="Data status, size and data cut.",
    )
    def health(data: Data) -> HealthOut:
        return data.catalog.health()

    @r.get(
        "/teams",
        summary="List the teams that can be scouted",
        description="Decision: which team to scout or prepare against.\n\n"
        "Every team with a game before the data cut, by display name. `slug` is "
        "the team key in every other route; `games` counts the latest `season`, `all_games` and "
        "`series` every game in the data; `competition` is the team's latest home league.",
        response_description="Teams, sorted by name.",
    )
    def teams(data: Data) -> list[TeamEntry]:
        return data.catalog.teams

    @r.get(
        "/planned",
        summary="List the matches still to be played",
        description="Decision: who is the next opponent to prepare for?\n\n"
        "Matches on the calendar with at least one team of /api/teams, soonest first; empty "
        "when none is planned.",
        response_description="Planned matches, soonest first.",
    )
    def planned(data: Data) -> list[PlannedMatch]:
        return data.catalog.planned()

    @r.get(
        "/players",
        summary="List the players' countries and regions",
        description="Decision: which flag to put next to a player, and which players to filter "
        "by where they are from.\n\n"
        "Each handle's country and region. Show the source with the flags.",
        response_description="Source, snapshot date and handle -> country and region.",
    )
    def player_places(data: Data) -> PlayerPlacesOut:
        return data.catalog.places

    @r.get(
        "/champions",
        summary="List every champion seen in a draft",
        description="Decision: which champion to name when filling a draft.\n\n"
        "Champion names as the data spells them (picks and bans, all leagues), "
        "with the key of the Data Dragon square icon. Show Riot's legal notice with the icons.",
        response_description="Champions, sorted by name.",
    )
    def champions(data: Data) -> list[ChampionEntry]:
        return data.catalog.champions

    @r.get(
        "/accuracy",
        summary="Show how often each call the app makes came true",
        description="Decision: how far to trust each call, and which numbers are only a record.\n\n"
        "One row per call the app makes (`kind`): how often it came true on games its rule "
        "never saw (`ours`, count of total), how often a plain guess did on the same tries "
        "(`guess`), `better` and `result` (`holds_up`: the call is a flag, "
        "`record_only`: shown as what happened, `too_few_games`). `history_only` lists the "
        "served numbers that are a record and never a forecast. A flag in "
        "/api/teams/{team}/flags has the `kind` of its row. The method is in "
        "docs/evaluation.md.",
        response_description="The accuracy rows and the history-only list.",
        responses=NO_DATA,
    )
    def accuracy(data: Data) -> AccuracyOut:
        if data.accuracy is None:
            raise NotFound(ErrorCode.not_found, path="/api/accuracy")
        return data.accuracy

    return r


def scoped() -> APIRouter:
    r = APIRouter(prefix="/api/teams/{team}", tags=["data"], dependencies=[Applicable])

    @r.get(
        "/filters",
        summary="List the values one team's filters take",
        description="Decision: which season, event, patch or opponent to cut this team's "
        "answers to.\n\n"
        "The `seasons` and `events` (the `window` to send) and the `patches` the team has games "
        "in before the data cut, with their game counts, never day counts; and, for one window "
        "(`window`, else the default of the team routes, echoed in `window`), the `opponents` "
        "the opponent routes answer for. `players` lists who played for the team. A patch "
        'range is `window` "patches-<first>-<last>" over two patches listed here. Game filters '
        "(`window`, "
        "`opponent`, `game_number`, `side`, `patch`, `phase`) narrow the games an answer "
        "counts, row filters (`player`, `role`, `champion`) its rows; a filter the route "
        "cannot apply gives 422 `invalid_request`.",
        response_description="Filter values, newest first.",
        responses=problem(
            404,
            "unknown team or window",
            ErrorCode.team_not_found,
            ErrorCode.window_not_found,
        )
        | problem(422, "a value over its length limit", ErrorCode.invalid_request),
    )
    def filter_values(
        team: Team, data: Data, policy: Policy, window: WindowKey = None
    ) -> FiltersOut:
        f = policy.filters(team, window, None, meta=True)
        return data.catalog.filter_values(team, f.named)

    return r
