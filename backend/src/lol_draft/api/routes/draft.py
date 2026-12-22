from typing import Annotated

from fastapi import APIRouter, Query

from lol_draft.api.deps import Applicable, Counters, Policy
from lol_draft.api.params import Opponent, TeamPath
from lol_draft.api.responses import problem
from lol_draft.schemas.board import Board, Forecast
from lol_draft.schemas.enums import ErrorCode
from lol_draft.schemas.ledger import Ledger
from lol_draft.schemas.rules import BoardIn, LedgerIn
from lol_draft.services.draft.board import build_board, forecast
from lol_draft.services.draft.ledger import build_ledger

UNKNOWN_TEAM = problem(404, "unknown team slug in the body", ErrorCode.team_not_found)
RULE_BROKEN = problem(
    422,
    "a draft rule is broken (the rule as `code`), or the request has the wrong shape",
    ErrorCode.invalid_request,
    ErrorCode.wrong_turn,
    ErrorCode.picked_earlier,
)


def router() -> APIRouter:
    r = APIRouter(prefix="/api", tags=["draft"])

    @r.get(
        "/teams/{team}/forecast",
        dependencies=[Applicable],
        summary="Forecast one team's first bans and first picks",
        description="Decision: which champions to ban in phase 1 against this team.\n\n"
        "Before the draft: the team's likeliest bans at the first step and first "
        "picks over all roles, against `opponent`. Each list sums plain counted rates (the "
        "players' recent champions, the team's habits, the league's latest 60 games), each "
        "shown with its count in `why`. Champions in `gone` are left out. A ranked list from "
        "counts, not a probability.",
        response_description="Five bans and five first picks, best first.",
        responses=problem(
            404,
            "unknown team, or no games in the window",
            ErrorCode.team_not_found,
            ErrorCode.no_games_in_window,
        )
        | problem(422, "the opponent is the team itself", ErrorCode.same_team),
    )
    def forecast_route(
        team: TeamPath,
        opponent: Opponent,
        policy: Policy,
        counters: Counters,
        gone: Annotated[
            list[str] | None,
            Query(
                description="Champions locked by earlier games of the series (Fearless); "
                "repeat for several.",
                examples=[["Ahri", "Rumble"]],
            ),
        ] = None,
    ) -> Forecast:
        f = policy.matchup(team, opponent, meta=True)
        return forecast(counters, f.team, f.opponent, gone=frozenset(gone or []))

    @r.post(
        "/draft/board",
        summary="Show the live draft board for a series",
        description="Decision: which champion to ban or pick at the next step of the live "
        "draft.\n\n"
        "Send the series so far (the last game may be in progress). Checks every "
        "step against the 20-step tournament order and hard Fearless, then returns the series "
        "state, both lineups, lane gold for picked lanes, and the lists for the team acting "
        "next: our options when it is `teams[0]`, else a forecast of the other team. Lists are "
        "plain sums of counted rates, each reason a code with its count; not win chances.",
        response_description="The board after the given steps.",
        responses=UNKNOWN_TEAM | RULE_BROKEN,
    )
    def board(s: BoardIn, counters: Counters, policy: Policy) -> Board:
        for team in s.teams:
            policy.team(team)
        return build_board(counters, s)

    @r.post(
        "/draft/fearless",
        summary="Track what each team has left in a Fearless series",
        description="Decision: which champions to save or deny for the later games of a "
        "Fearless series.\n\n"
        "Send the series so far. Returns the champions locked for both teams and those banned "
        "in the game in progress, each player's pool picks still open (decayed score of their "
        "games, half-life 20) with how far they cover the games left, "
        "picks new on stage per game, and the lane answers still open for each pick of the "
        "game in progress. The comfort count is "
        "context, not a forecast.",
        response_description="The Fearless ledger.",
        responses=UNKNOWN_TEAM | RULE_BROKEN,
    )
    def fearless(s: LedgerIn, counters: Counters, policy: Policy) -> Ledger:
        for team in s.teams:
            policy.team(team)
        return build_ledger(counters, s)

    return r
