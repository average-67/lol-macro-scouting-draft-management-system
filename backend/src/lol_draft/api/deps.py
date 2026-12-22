from typing import TYPE_CHECKING, Annotated, NamedTuple

from fastapi import Depends, Request

from lol_draft.api.params import (  # noqa: TC001 - FastAPI reads these annotations at runtime
    ChampionName,
    GameNumber,
    HistoryChampion,
    HistoryHowCut,
    HistoryNumber,
    HistoryOpponent,
    HistoryPatch,
    HistoryResult,
    Opponent,
    PlayerName,
    RoleCut,
    SideFilter,
    SideOnly,
    TeamPath,
    WindowKey,
)
from lol_draft.api.policy import Filters, Matchup, RequestPolicy
from lol_draft.core.errors import InvalidInput
from lol_draft.core.part import Part
from lol_draft.core.windows import ALL
from lol_draft.dao.answers import AnswerDao
from lol_draft.dao.catalog import Catalog
from lol_draft.dao.counters import CounterDao
from lol_draft.schemas.enums import ErrorCode, GameResult, HistoryHow, Role, Side

if TYPE_CHECKING:
    from fastapi.dependencies.models import Dependant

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
        "how",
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
    return policy.filters(team, window or ALL, None)


def matchup_filters(
    team: TeamPath, opponent: Opponent, policy: Policy, window: WindowKey = None
) -> Matchup:
    return policy.matchup(team, opponent, window, meta=True)


class HistoryCut(NamedTuple):
    opponent: str | None
    champion: str | None
    patch: str | None
    player: str | None = None
    side: Side | None = None
    result: GameResult | None = None
    how: HistoryHow | None = None
    game_number: int | None = None


# the window defaults to every game: the meetings a coach looks for are not in the meta window
def history_filters(team: TeamPath, policy: Policy, window: WindowKey = None) -> Filters:
    return policy.filters(team, window or ALL, None)


class HistoryWho(NamedTuple):
    champion: str | None
    how: HistoryHow | None
    player: str | None


def history_who(
    champion: HistoryChampion = None,
    how: HistoryHowCut = None,
    player: PlayerName = None,
) -> HistoryWho:
    if how and not champion:
        raise InvalidInput(ErrorCode.invalid_request, field="how", reason="champion_required")
    return HistoryWho(champion, how, player)


class HistoryWhich(NamedTuple):
    patch: str | None
    side: Side | None
    game_number: int | None
    result: GameResult | None


def history_which(
    patch: HistoryPatch = None,
    side: SideOnly = None,
    game_number: HistoryNumber = None,
    result: HistoryResult = None,
) -> HistoryWhich:
    return HistoryWhich(patch, side, game_number, result)


def history_cut(
    team: TeamPath,
    policy: Policy,
    who: Annotated[HistoryWho, Depends(history_who)],
    which: Annotated[HistoryWhich, Depends(history_which)],
    opponent: HistoryOpponent = None,
) -> HistoryCut:
    if opponent is not None:
        policy.pair(team, opponent)
    return HistoryCut(
        opponent,
        who.champion,
        which.patch,
        who.player,
        which.side,
        which.result,
        who.how,
        which.game_number,
    )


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
