from typing import Annotated

from fastapi import APIRouter, Path, Query
from pydantic import TypeAdapter

from lol_draft.api.deps import (
    Answers,
    MatchupFilters,
    OpponentFilters,
    PartFilter,
    SidePartFilter,
    TeamFilters,
    problem,
)
from lol_draft.api.policy import Filters, Matchup
from lol_draft.core.errors import NotFound
from lol_draft.dao.answers import AnswerDao
from lol_draft.schemas.base import Scoped, WindowUsed
from lol_draft.schemas.draft_habits import DraftHabitsOut, TargetBan
from lol_draft.schemas.economy import EconomyOut
from lol_draft.schemas.enums import ErrorCode, Feature, MapKind, MapPhase
from lol_draft.schemas.fearless import FearlessOut
from lol_draft.schemas.jungle import JungleOut
from lol_draft.schemas.maps import MapOut
from lol_draft.schemas.matchup import MatchupOut
from lol_draft.schemas.objectives import ObjectivesOut
from lol_draft.schemas.players import PlayersOut
from lol_draft.schemas.sheet import SheetOut
from lol_draft.services import sheet as sheet_service
from lol_draft.services.rows import WHOLE, Part

ERRORS = problem(
    404,
    "unknown team or window; nothing stored for it (`no_games_in_window`) or too few games "
    "to publish (`below_privacy_floor`: a slice of one game; params team, window, feature). "
    "Both name the cut that emptied the answer: `side`, `game_number`, `opponent` or `phase` "
    "when sent.",
    ErrorCode.team_not_found,
    ErrorCode.window_not_found,
    ErrorCode.no_games_in_window,
    ErrorCode.below_privacy_floor,
) | problem(
    422,
    "both game_number and side, a bad opponent (`invalid_opponent`, params team, window and "
    "reason: same_team, last_window or no_games_in_window), or a value over its length limit",
    ErrorCode.invalid_request,
    ErrorCode.invalid_opponent,
)
BANS = TypeAdapter(list[TargetBan])


# `cut` is the opponent or the map phase; the 404 names every cut sent, so the client can drop it
def stored(
    answers: AnswerDao,
    feature: Feature,
    f: Filters | Matchup,
    part: Part = WHOLE,
    **cut: str | None,
) -> object:
    phase = cut.get("phase")
    slice_ = f"phase:{phase}" if phase else part.key
    key = {"team": f.team, "window": f.window, "opponent": cut.get("opponent"), "slice": slice_}
    found = answers.get(feature, **key)
    if found is None:
        named = {"side": part.side, "game_number": part.game_number, **cut}
        params = {k: v for k, v in named.items() if v}
        code = (
            ErrorCode.below_privacy_floor
            if answers.below_floor(feature, **key)
            else ErrorCode.no_games_in_window
        )
        extra = {"feature": feature} if code == ErrorCode.below_privacy_floor else {}
        raise NotFound(code, team=f.team, window=f.window, **extra, **params)
    return found


def scoped[T: Scoped](out: T, f: Filters | Matchup) -> T:
    return out.model_copy(update={"window": WindowUsed(value=f.window, games=f.games)})


def router() -> APIRouter:
    r = APIRouter(prefix="/api/teams/{team}", tags=["team"], responses=ERRORS)

    @r.get(
        "/players",
        summary="Show one team's lineup and champion pools",
        description="Decision: which players' comfort picks to ban or play around.\n\n"
        "Per role the player of the team's latest game in the window, with each champion's "
        "games and wins, career games and the rookie flag; players of the last five games "
        "outside the lineup; how much of the previous event's core is left. With game_number "
        "or side the pools count only those games.",
        response_description="The lineup and pools.",
    )
    def players(f: TeamFilters, part: PartFilter, answers: Answers) -> PlayersOut:
        return scoped(PlayersOut.model_validate(stored(answers, Feature.players, f, part)), f)

    @r.get(
        "/draft-habits",
        summary="Show how one team drafts",
        description="Decision: which champions to ban and which picks to expect from this team.\n\n"
        "Record, champions picked, banned and faced with the lift over the league's pick "
        "rate, first bans and picks, slots and phases, pick order by role, blind picks, side "
        "and pick order choices, beside every team in the same window. With `opponent`, "
        "`target_bans` lists past bans against that team: history, never a forecast, always over "
        "the whole window. With game_number or side, the rest is over those games only.",
        response_description="The draft habits.",
    )
    def draft_habits(f: OpponentFilters, part: PartFilter, answers: Answers) -> DraftHabitsOut:
        out = scoped(
            DraftHabitsOut.model_validate(stored(answers, Feature.draft_habits, f, part)), f
        )
        if f.opponent is None:
            return out
        bans = answers.get(Feature.draft_habits, team=f.team, window=f.window, opponent=f.opponent)
        return out.model_copy(update={"target_bans": BANS.validate_python(bans or [])})

    @r.get(
        "/fearless",
        summary="Show how one team's main champions hold up in a Fearless series",
        description="Decision: which champions to expect early and which late in a Fearless "
        "series.\n\n"
        "The 8 champions the team picked or banned most, by game of the series, counted only "
        "where the champion was still open, beside every team in the window.",
        response_description="The champions by game of the series.",
    )
    def fearless(f: TeamFilters, answers: Answers) -> FearlessOut:
        return scoped(FearlessOut.model_validate(stored(answers, Feature.fearless, f)), f)

    @r.get(
        "/objectives",
        summary="Show one team's turrets, dragons and vision",
        description="Decision: which objectives to contest or trade against this team.\n\n"
        "Turrets taken and lost, the first turret against the league for the team's side mix, "
        "dragon share, control wards, vision and wards cleared, and the league's firsts and "
        "blue-side wins. Games of 10:00 or longer in the window, against the same leagues. With "
        "side the team's rows count only its games on that side; the leagues stay whole.",
        response_description="The objectives.",
    )
    def objectives(f: TeamFilters, part: SidePartFilter, answers: Answers) -> ObjectivesOut:
        return scoped(ObjectivesOut.model_validate(stored(answers, Feature.objectives, f, part)), f)

    @r.get(
        "/economy",
        summary="Show one team's gold and lanes",
        description="Decision: which lanes to play for and when this team gets ahead.\n\n"
        "Gold lead at 15:00 with its trend, the gold curve by minute, lane gold at 15:00 per "
        "role, each role's main player's creep score against the league, and turret plates. "
        "Games of 10:00 or longer in the window, against the same leagues. With side the team's "
        "rows count only its games on that side; the leagues stay whole.",
        response_description="The economy.",
    )
    def economy(f: TeamFilters, part: SidePartFilter, answers: Answers) -> EconomyOut:
        return scoped(EconomyOut.model_validate(stored(answers, Feature.economy, f, part)), f)

    @r.get(
        "/maps/{kind}",
        summary="Show where one team's wards, kills or deaths fall",
        description="Decision: where to ward, contest and pressure on the map against this "
        "team.\n\n"
        "Spots per map cell on a 20 x 20 grid of the map image, cells of 8+ spots only, beside "
        "every team-game of the same leagues in the window. Ward spots are estimated. With "
        "`phase` the cells count only the spots of that part of the game; `phases` and "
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
        found = stored(answers, Feature(f"maps_{kind}"), f, phase=phase)
        return scoped(MapOut.model_validate(found), f)

    @r.get(
        "/jungle",
        summary="Show where one team's jungler starts, against the league",
        description="Decision: which side of the map to expect the jungler on early.\n\n"
        "The league's top-half start rate per map side, the team's own season rate with a "
        "verdict (like the league unless 30+ games and beyond chance across the league's "
        "teams), and where the league's first scuttle followed each start.",
        response_description="The jungle start.",
    )
    def jungle(f: TeamFilters, answers: Answers) -> JungleOut:
        return scoped(JungleOut.model_validate(stored(answers, Feature.jungle, f)), f)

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
        "shared league), the bans each team aimed at the other in the window (history, never a "
        "forecast), the opponent's first picks, the bans every team aimed at `team`, and the "
        "opponent's players with at most one comfort champion. No win chance.",
        response_description="The matchup.",
    )
    def matchup(f: MatchupFilters, answers: Answers) -> MatchupOut:
        return scoped(
            MatchupOut.model_validate(stored(answers, Feature.matchup, f, opponent=f.opponent)), f
        )

    @r.get(
        "/sheet",
        summary="Print the one-page draft sheet against one opponent",
        description="Decision: what to keep on the desk during the draft.\n\n"
        "The lineup with pools, the most picked champions per role, first bans and picks, the "
        "team's bans against `opponent`, and its main champions by game of a Fearless series: "
        "the players, draft-habits, fearless and matchup answers of the window put on one "
        "page, nothing counted anew.",
        response_description="The draft sheet.",
    )
    def sheet(f: MatchupFilters, answers: Answers) -> SheetOut:
        return scoped(
            sheet_service.compose(
                PlayersOut.model_validate(stored(answers, Feature.players, f)),
                DraftHabitsOut.model_validate(stored(answers, Feature.draft_habits, f)),
                FearlessOut.model_validate(stored(answers, Feature.fearless, f)),
                MatchupOut.model_validate(stored(answers, Feature.matchup, f, opponent=f.opponent)),
            ),
            f,
        )
