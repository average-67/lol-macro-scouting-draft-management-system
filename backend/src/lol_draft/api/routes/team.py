from typing import Annotated

from fastapi import APIRouter, Path, Query

from lol_draft.api.deps import (
    Answers,
    HistoryCutFilter,
    HistoryFilters,
    MatchupFilters,
    PartFilter,
    Policy,
    RoleCutFilter,
    RowCut,
    RowCutFilter,
    SidePartFilter,
    TeamFilters,
    TeamPath,
    problem,
)
from lol_draft.api.policy import Filters, Matchup
from lol_draft.core.evidence import HISTORY_NOTE
from lol_draft.core.part import WHOLE, Part
from lol_draft.dao.answers import AnswerDao, AnswerKey
from lol_draft.schemas.draft_habits import HabitsOut
from lol_draft.schemas.economy import EconomyOut
from lol_draft.schemas.enums import ErrorCode, Feature, MapKind, MapPhase
from lol_draft.schemas.flags import FlagsOut
from lol_draft.schemas.history import HistoryOut
from lol_draft.schemas.maps import MapOut
from lol_draft.schemas.matchup import MatchupOut
from lol_draft.schemas.objectives import ObjectivesOut
from lol_draft.schemas.players import PlayersOut
from lol_draft.schemas.protect import ProtectOut
from lol_draft.schemas.replay import ReplayIndexOut, ReplayOut
from lol_draft.schemas.scope import Scoped, ScopeOut
from lol_draft.schemas.sheet import SheetOut
from lol_draft.services import economy as economy_service
from lol_draft.services import history as history_service
from lol_draft.services import players as players_service
from lol_draft.services import sheet as sheet_service

ERRORS = problem(
    404,
    "unknown team or window, or nothing stored for it (`no_games_in_window`: the cut that "
    "emptied the answer is named: `side`, `game_number`, `opponent` or `phase` when sent).",
    ErrorCode.team_not_found,
    ErrorCode.window_not_found,
    ErrorCode.no_games_in_window,
) | problem(
    422,
    "both game_number and side, the opponent is the team (`same_team`), an opponent without "
    "games in the window (`invalid_opponent`, params team, window, reason), or a value over its "
    "length limit",
    ErrorCode.invalid_request,
    ErrorCode.invalid_opponent,
    ErrorCode.same_team,
)


def scope(f: Filters | Matchup, part: Part = WHOLE, cuts: RowCut | None = None) -> ScopeOut:
    return ScopeOut(
        window=f.window,
        played=f.games,
        side=part.side,
        game_number=part.game_number,
        opponent=f.opponent,
        player=cuts.player if cuts else None,
        role=cuts.role if cuts else None,
        champion=cuts.champion if cuts else None,
    )


# a stored answer with what it counted; the one place a team route reads an answer. `cut` is the
# game number or side of players, draft habits, objectives and economy, or a map layer's phase
def served[T: Scoped](
    answers: AnswerDao,
    feature: Feature,
    model: type[T],
    f: Filters | Matchup,
    cut: Part | MapPhase | None = WHOLE,
) -> T:
    part, phase = (cut, None) if isinstance(cut, Part) else (WHOLE, cut)
    # the matchup is the only answer stored per opponent
    opponent = f.opponent if feature == Feature.matchup else None
    key = AnswerKey.of(f.team, f.window, opponent=opponent, part=part, phase=phase)
    return model.model_validate(answers.read(feature, key)).model_copy(
        update={"scope": scope(f, part)}
    )


def router() -> APIRouter:
    r = APIRouter(prefix="/api/teams/{team}", tags=["team"], responses=ERRORS)

    @r.get(
        "/players",
        summary="Show one team's lineup and champion pools",
        description="Decision: which players' comfort picks to ban or play around.\n\n"
        "Per role the player of the team's latest game in the window, with each champion's "
        "games and wins, career games and the rookie flag; players of the last five games "
        "outside the lineup; how much of the previous event's core is left. With game_number "
        "or side the pools count only those games. With `player`, `role` or `champion` only those "
        "rows come back (`champion`: the pool rows on it); `kept`, `event` and `stale` "
        "are then null.",
        response_description="The lineup and pools.",
    )
    def players(
        f: TeamFilters,
        part: PartFilter,
        answers: Answers,
        cuts: RowCutFilter,
    ) -> PlayersOut:
        out = served(answers, Feature.players, PlayersOut, f, part)
        cut = players_service.cut(out, cuts.player, cuts.role, cuts.champion)
        return cut.model_copy(update={"scope": scope(f, part, cuts)})

    @r.get(
        "/habits",
        summary="Show how one team drafts",
        description="Decision: which champions to ban and which picks to expect from this team.\n\n"
        "Record, champions picked, banned and faced with the lift over the other teams' pick "
        "rate, first bans and picks, side and pick order choices, and how the main champions "
        "hold up by game of a Fearless series (`fearless`, the whole window only), beside "
        f"every other team in the window. {HISTORY_NOTE} With game_number or side, the answer is "
        "over those games only. The bans against one opponent are in `/matchup`.",
        response_description="The draft habits.",
    )
    def draft_habits(f: TeamFilters, part: PartFilter, answers: Answers) -> HabitsOut:
        return served(answers, Feature.habits, HabitsOut, f, part)

    @r.get(
        "/flags",
        summary="Show the lines one team repeats in its bans and picks",
        description="Decision: which champions to ban or expect because this team takes them in "
        "a large share of its games.\n\n"
        "Champions the team banned (`ban_line`) or picked (`pick_line`) in 30% or more of its "
        "games, with 8 or more games in the window, beside the same count over the other teams "
        "of the window. A ban line repeats at the team's next event (`evidence`, `test` "
        "`ban_flags` in /api/reference); a pick line is history, never a forecast. Bans carry "
        "`series_count`: the series those games fall in.",
        response_description="The flags, largest share first.",
    )
    def flags(f: TeamFilters, answers: Answers) -> FlagsOut:
        return served(answers, Feature.flags, FlagsOut, f)

    @r.get(
        "/protect",
        summary="Show which of one team's picks opponents ban",
        description="Decision: which comfort picks to protect, or to save for a later game of "
        "the series.\n\n"
        "The team's three most played picks of its latest 30 games (3 or more picks each), with "
        "how often opponents banned each in the team's games of the window, beside the same "
        "champion's ban count in games without the team. Opponents ban these picks more than "
        "the league does (`evidence`, `test` `protect` in /api/reference).",
        response_description="The protect list, most played first.",
    )
    def protect(f: TeamFilters, answers: Answers) -> ProtectOut:
        return served(answers, Feature.protect, ProtectOut, f)

    @r.get(
        "/objectives",
        summary="Show one team's turrets, dragons and vision",
        description="Decision: which objectives to contest or trade against this team.\n\n"
        "Turrets taken and lost, the first turret against the league for the team's side mix, "
        "dragon share, control wards, vision and wards cleared, where the jungler starts "
        "(`jungle`, the whole window only), and the league's firsts and blue-side wins. "
        "Games of 10:00 or longer in the window, against the same leagues. With "
        "side the team's rows count only its games on that side; the leagues stay whole.",
        response_description="The objectives.",
    )
    def objectives(f: TeamFilters, part: SidePartFilter, answers: Answers) -> ObjectivesOut:
        return served(answers, Feature.objectives, ObjectivesOut, f, part)

    @r.get(
        "/economy",
        summary="Show one team's gold and lanes",
        description="Decision: which lanes to play for and when this team gets ahead.\n\n"
        "Gold lead at 15:00 with its trend, the gold curve by minute, lane gold at 15:00 per "
        "role, each role's main player's creep score against the league. "
        "Games of 10:00 or longer in the window, against the same leagues. With side the team's "
        "rows count only its games on that side; the leagues stay whole. With `player` or `role` "
        "only those rows of `roles` and `players` come back; `gd15`, `gold`, `closes_when_ahead` "
        "and `outer_plates` are then null.",
        response_description="The economy.",
    )
    def economy(
        f: TeamFilters,
        part: SidePartFilter,
        answers: Answers,
        cuts: RoleCutFilter,
    ) -> EconomyOut:
        out = served(answers, Feature.economy, EconomyOut, f, part)
        cut = economy_service.cut(out, cuts.player, cuts.role)
        return cut.model_copy(update={"scope": scope(f, part, cuts)})

    @r.get(
        "/maps/{kind}",
        summary="Show where one team's wards, kills or deaths fall",
        description="Decision: where to ward, contest and pressure on the map against this "
        "team.\n\n"
        "Spots per map cell on a 20 x 20 grid of the map image, cells of 8+ spots only, beside "
        "every team-game of the same leagues in the window. Ward spots are estimated (`evidence`). "
        "With `phase` the cells count only the spots of that part of the game; `phases` and "
        "`minutes` are the same in every phase.",
        response_description="The map layer.",
    )
    def maps(
        kind: Annotated[MapKind, Path(description="wards, kills or deaths.")],
        f: TeamFilters,
        answers: Answers,
        phase: Annotated[
            MapPhase | None,
            Query(
                description="Only the spots of this part of the game: laning 0:00-14:00, mid "
                "14:00-25:00, late 25:00 on. None: the whole game.",
            ),
        ] = None,
    ) -> MapOut:
        return served(answers, Feature(f"maps_{kind}"), MapOut, f, phase)

    _record_routes(r)
    _pair_routes(r)
    return r


def _pair_routes(r: APIRouter) -> None:
    @r.get(
        "/matchup",
        summary="Compare one team with its next opponent before the series",
        description="Decision: what to expect from this opponent in game 1 and whose pool a "
        "ban can empty.\n\n"
        "Both teams' records in the latest season of the window with one word (`clear_edge` "
        "at 15 points or more, `close` under it, `none` under 10 games each or without a "
        "shared league), the bans each team aimed at the other in the window (`our_bans`, "
        "`their_bans`: history, never a forecast), their meetings, the opponent's side and pick "
        "order by game number, and the opponent's players with at most one comfort champion. "
        "`win` is the rating-and-side chance before the draft; the draft adds nothing "
        "(`draft_adds`). The opponent's first picks are `first_picks` of its /habits.",
        response_description="The matchup.",
    )
    def matchup(f: MatchupFilters, answers: Answers) -> MatchupOut:
        return served(answers, Feature.matchup, MatchupOut, f)

    @r.get(
        "/sheet",
        summary="Print the one-page draft sheet against one opponent",
        description="Decision: what to keep on the desk during the draft.\n\n"
        "The lineup with pools, the most picked champions per role, first bans and picks, the "
        "bans of each team against the other (`our_bans`, `their_bans`): rows of the players, "
        "habits and matchup answers of the window put on one page, nothing counted anew.",
        response_description="The draft sheet.",
    )
    def sheet(f: MatchupFilters, answers: Answers) -> SheetOut:
        pair = served(answers, Feature.matchup, MatchupOut, f)
        return sheet_service.compose(
            served(answers, Feature.players, PlayersOut, f),
            served(answers, Feature.habits, HabitsOut, f),
            pair,
        ).model_copy(update={"scope": pair.scope})


def _record_routes(r: APIRouter) -> None:
    @r.get(
        "/history",
        summary="List one team's series and games with their drafts",
        description="Decision: what this team played and drafted, game by game; with `opponent` "
        "the meetings of two teams.\n\n"
        "Series newest first, each with its date, opponent, score and games: side, result, "
        "picks and bans of both teams. `window` defaults to all games. `opponent`, `champion` "
        "(picked or banned by either team) and `patch` keep only the games that match; "
        "`record` and `series_record` count what is listed. "
        f"{HISTORY_NOTE}",
        response_description="The series, newest first.",
    )
    def history(f: HistoryFilters, found: HistoryCutFilter, answers: Answers) -> HistoryOut:
        out = served(answers, Feature.history, HistoryOut, f)
        shown = history_service.cut(out, found.opponent, found.champion, found.patch)
        return shown.model_copy(
            update={
                "scope": ScopeOut(
                    window=f.window,
                    played=f.games,
                    opponent=found.opponent,
                    champion=found.champion,
                    patch=found.patch,
                )
            }
        )

    @r.get(
        "/replay",
        summary="Replay one series' drafts against the board's call",
        description="Decision: would the board have named what this team took, step by step?\n\n"
        "With `series` (a `key` of /history with `replay` true) each game of the series with the "
        "team's draft steps: the five names the board showed before the step (scored on data "
        "from before the series), what the team took, whether it was among them and the running "
        "hit count of the series. Without `series`, the series that can be replayed. The lists "
        "repeat (`evidence`, `test` `draft_lists` in /api/reference).",
        response_description="The replay, or the index of replayable series.",
    )
    def replay(
        team: TeamPath,
        policy: Policy,
        answers: Answers,
        series: Annotated[
            str | None,
            Query(
                max_length=80,
                description="A series key from /history, `date-team-team`. None: the index.",
                examples=["2026-03-12-example-esports-sample-gaming"],
            ),
        ] = None,
    ) -> ReplayOut | ReplayIndexOut:
        policy.team(team)
        if series is None:
            return ReplayIndexOut.model_validate(
                answers.read(Feature.replay, AnswerKey.of(team, ""))
            )
        return ReplayOut.model_validate(
            answers.read(Feature.replay, AnswerKey.for_series(team, series))
        )
