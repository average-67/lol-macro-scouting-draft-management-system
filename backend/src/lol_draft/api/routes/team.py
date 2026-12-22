from typing import Annotated

from fastapi import APIRouter, Path, Query

from lol_draft.api.deps import (
    Answers,
    Applicable,
    Counters,
    DetailFilters,
    HistoryCutFilter,
    HistoryFilters,
    MatchupFilters,
    PartFilter,
    Policy,
    RoleCutFilter,
    RowCutFilter,
    SidePartFilter,
    TeamFilters,
)
from lol_draft.api.params import Gone, Team
from lol_draft.api.policy import Filters, Matchup
from lol_draft.api.responses import problem
from lol_draft.core.errors import NotFound
from lol_draft.core.evidence import HISTORY_NOTE
from lol_draft.core.part import WHOLE, Part
from lol_draft.dao.answers import AnswerDao, AnswerKey
from lol_draft.schemas.champions import ChampionsOut
from lol_draft.schemas.draft_habits import HabitsOut
from lol_draft.schemas.economy import EconomyOut
from lol_draft.schemas.enums import ErrorCode, Feature, MapKind, MapPhase
from lol_draft.schemas.flags import FlagsOut
from lol_draft.schemas.history import HistoryOut
from lol_draft.schemas.items import ItemsOut
from lol_draft.schemas.lines import LinesOut
from lol_draft.schemas.maps import MapOut
from lol_draft.schemas.matchup import MatchupOut
from lol_draft.schemas.objectives import ObjectivesOut
from lol_draft.schemas.players import PlayersOut
from lol_draft.schemas.replay import ReplayOut
from lol_draft.schemas.sheet import SheetOut
from lol_draft.schemas.window import Windowed
from lol_draft.services import champions as champions_service
from lol_draft.services import economy as economy_service
from lol_draft.services import flags as flags_service
from lol_draft.services import history as history_service
from lol_draft.services import items as items_service
from lol_draft.services import lines as lines_service
from lol_draft.services import players as players_service
from lol_draft.services import sheet as sheet_service

ERRORS = problem(
    404,
    "unknown team or window, or nothing stored for it (`no_games_in_window`: the cut that "
    "emptied the answer is named: `side`, `game_number`, `opponent` or `phase` when sent; "
    "`no_round_detail`: the team has games in the window but none with in-game detail, as "
    "objectives, economy, items and the maps need).",
    ErrorCode.team_not_found,
    ErrorCode.window_not_found,
    ErrorCode.no_games_in_window,
    ErrorCode.no_round_detail,
) | problem(
    422,
    "both game_number and side, a filter the route cannot apply (`invalid_request`, params "
    "field, reason `filter_not_applicable`), the opponent is the team (`same_team`), an "
    "opponent without games in the window (`invalid_opponent`, params team, window, reason), or "
    "a value over its length limit",
    ErrorCode.invalid_request,
    ErrorCode.invalid_opponent,
    ErrorCode.same_team,
)


# a stored answer with what it counted; the one place a team route reads an answer. `cut` is the
# game number or side of players, draft habits, objectives and economy, or a map layer's phase
def served[T: Windowed](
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
        update={"window": f.named, "games": f.games}
    )


# the team's flags, composed from its stored whole-window answers
def flags_of(answers: AnswerDao, f: Filters | Matchup) -> FlagsOut:
    key = AnswerKey.of(f.team, f.window)
    found = flags_service.from_answers(lambda feature: answers.find(feature, key))
    if found is None:
        answers.read(Feature.objectives, key)  # raises no_round_detail for a result-only window
        raise NotFound(ErrorCode.no_games_in_window, team=f.team, window=f.window)
    return found.model_copy(update={"window": f.named, "games": f.games})


def router() -> APIRouter:
    r = APIRouter(
        prefix="/api/teams/{team}", tags=["team"], responses=ERRORS, dependencies=[Applicable]
    )

    @r.get(
        "/players",
        summary="Show one team's lineup and champion pools",
        description="Decision: which players' comfort picks to ban or play around.\n\n"
        "Per role the player of the team's latest game in the window, with each champion's "
        "games and wins, the rookie flag, their traits and when they reached level 6, 11 and 16; "
        "players of the last five games outside the lineup. With game_number "
        "or side the pools count only those games. With `player`, `role` or `champion` only those "
        "rows come back (`champion`: the pool rows on it); `event` "
        "is then null.",
        response_description="The lineup and pools.",
    )
    def players(
        f: TeamFilters,
        part: PartFilter,
        answers: Answers,
        cuts: RowCutFilter,
    ) -> PlayersOut:
        out = served(answers, Feature.players, PlayersOut, f, part)
        return players_service.cut(out, cuts.player, cuts.role, cuts.champion)

    @r.get(
        "/habits",
        summary="Show how one team drafts",
        description="Decision: which champions to ban and which picks to expect from this team.\n\n"
        "Record, champions picked, banned and banned against them, first bans and picks, side and "
        "pick order choices, and how the main champions "
        "hold up by game of a Fearless series (`fearless`, the whole window only), beside "
        f"the window's games the team did not play. {HISTORY_NOTE} With game_number or side, the "
        "answer is over those games only. The bans against one opponent are in `/matchup`.",
        response_description="The draft habits.",
    )
    def habits(f: TeamFilters, part: PartFilter, answers: Answers) -> HabitsOut:
        return served(answers, Feature.habits, HabitsOut, f, part)

    @r.get(
        "/flags",
        summary="Show the calls about one team that held up",
        description="Decision: which champions to ban or protect and which strengths to play "
        "around, from calls whose held-out test passed.\n\n"
        "Every call of the team that held up on games its rule never saw: red side after a win "
        "(`after_win_red`), gold at 15:00 (`gd15`), vision and wards cleared, and a player's "
        "traits (`trait_*`) when he is in the top or bottom three of his role. Each flag has the "
        "numbers behind it, the league's beside them; `kind` is the row of /api/accuracy that says "
        "how sure the call is. "
        "Records that did not hold up are in the other answers, never here.",
        response_description="The flags, in the fixed order of `kind`.",
    )
    def flags(f: TeamFilters, answers: Answers) -> FlagsOut:
        return flags_of(answers, f)

    @r.get(
        "/objectives",
        summary="Show one team's turrets, dragons and vision",
        description="Decision: which objectives to contest or trade against this team.\n\n"
        "Turrets taken and lost, the first turret against the league for the team's side mix, "
        "the first inhibitor, dragon share, vision and wards cleared, where the jungler starts "
        "(`jungle`, the whole window only). "
        "Games of 10:00 or longer in the window, against its own leagues. With "
        "side the team's rows count only its games on that side; the leagues stay whole.",
        response_description="The objectives.",
    )
    def objectives(f: DetailFilters, part: SidePartFilter, answers: Answers) -> ObjectivesOut:
        return served(answers, Feature.objectives, ObjectivesOut, f, part)

    @r.get(
        "/economy",
        summary="Show one team's gold and lanes",
        description="Decision: which lanes to play for and when this team gets ahead.\n\n"
        "Gold lead at 15:00 and the games ahead, lane gold at 15:00 per "
        "role, each role's main player's creep score and level 6, 11 and 16 clocks against the "
        "league. "
        "Games of 10:00 or longer in the window, against its own leagues. With side the team's "
        "rows count only its games on that side; the leagues stay whole. With `player` or `role` "
        "only those rows of `roles` and `players` come back; `gd15` "
        "and `outer_plates` are then null.",
        response_description="The economy.",
    )
    def economy(
        f: DetailFilters,
        part: SidePartFilter,
        answers: Answers,
        cuts: RoleCutFilter,
    ) -> EconomyOut:
        out = served(answers, Feature.economy, EconomyOut, f, part)
        return economy_service.cut(out, cuts.player, cuts.role)

    @r.get(
        "/maps/{kind}",
        summary="Show where one team's wards, kills or deaths fall",
        description="Decision: where to ward, contest and pressure on the map against this "
        "team.\n\n"
        "Spots per map cell on a 20 x 20 grid of the map image, every cell with a spot, beside "
        "every team-game of its own leagues in the window. "
        "With `phase` the cells count only the spots of that part of the game; `phases` and "
        "`minutes` are the same in every phase. A ward map counts only the games outside 2026-01 "
        "to 2026-06 (undercounted placements): `team_games` counts them, `no_data_games` the rest.",
        response_description="The map layer.",
    )
    def maps(
        kind: Annotated[MapKind, Path(description="wards, kills or deaths.")],
        f: DetailFilters,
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

    _build_routes(r)
    _record_routes(r)
    _pair_routes(r)
    return r


def _build_routes(r: APIRouter) -> None:
    @r.get(
        "/champions",
        summary="Show how one team plays each of its champions",
        description="Decision: what to expect when this team locks a champion.\n\n"
        "Per champion and role: games and wins, who plays it, side, first picks, the game of the "
        "series, its usual items with the clock of the first one, ultimates per game and the "
        "champions picked beside it. Items and ultimates count the games with in-game detail "
        f"(`detail_games`). {HISTORY_NOTE} `player`, `role` and `champion` keep only those rows.",
        response_description="The champions, most games first.",
    )
    def team_champions(f: TeamFilters, answers: Answers, cuts: RowCutFilter) -> ChampionsOut:
        out = served(answers, Feature.champions, ChampionsOut, f)
        return champions_service.cut(out, cuts.player, cuts.role, cuts.champion)

    @r.get(
        "/items",
        summary="Show what one team's players build, and when",
        description="Decision: when each player's first item lands and what it will be.\n\n"
        "Per role and player the clock of the first finished item and how often it came by 12:00, "
        "beside the league in the role; the usual first item, first two items and boots; and the "
        "small runes that leave an item (Magical Footwear, Biscuit Delivery, Triple Tonic). Games "
        "with in-game detail in the window, against its own leagues. `player` and `role` keep "
        "only those rows.",
        response_description="The items per role and player.",
    )
    def items(f: DetailFilters, answers: Answers, cuts: RoleCutFilter) -> ItemsOut:
        out = served(answers, Feature.items, ItemsOut, f)
        return items_service.cut(out, cuts.player, cuts.role)


def _pair_routes(r: APIRouter) -> None:
    @r.get(
        "/matchup",
        summary="Compare one team with its next opponent before the series",
        description="Decision: what to expect from this opponent in game 1 and whose pool a "
        "ban can empty.\n\n"
        "Both teams' records in the latest season of the window with one word (`edge` "
        "at 15 points or more, `close` under it, `none` under 10 games each or without a "
        "shared league), the bans each team aimed at the other in the window (`team_bans`, "
        "`opponent_bans`: history, never a forecast), their meetings, the opponent's side and pick "
        "order by game number, and the opponent's players with at most one comfort champion. "
        "`win` is the rating-and-side chance before the draft, `blue` and `red` in percent. "
        "The opponent's first picks are `first_picks` of its /habits.",
        response_description="The matchup.",
    )
    def matchup(f: MatchupFilters, answers: Answers) -> MatchupOut:
        return served(answers, Feature.matchup, MatchupOut, f)

    @r.get(
        "/lines",
        summary="Show the bans two teams aim at each other, with the replacements",
        description="Decision: which champions to protect and which to target against this "
        "opponent, and what the player hit would pick instead.\n\n"
        "`protect`: the opponent's most frequent bans against the team; `target`: the team's "
        "most frequent bans against the opponent (the `opponent_bans` and `team_bans` of "
        "/matchup). Each champion has the player of the current lineup whose pool holds it and "
        "his 3 likeliest open picks without it and without `gone` (`instead`). A record of past "
        "bans, never a forecast; the accuracy row `protect` is record_only.",
        response_description="The two ban lists with their replacements.",
    )
    def lines(
        f: MatchupFilters, answers: Answers, counters: Counters, gone: Gone = None
    ) -> LinesOut:
        pair = served(answers, Feature.matchup, MatchupOut, f)
        return lines_service.build_lines(counters, pair, f.team, f.opponent, frozenset(gone or []))

    @r.get(
        "/sheet",
        summary="Give the rows of the one-page draft sheet against one opponent",
        description="Decision: what to keep on the desk during the draft.\n\n"
        "The source of the planner page: the lineup with pools, the first bans and first picks, "
        "the bans of each team against the other (`team_bans`, `opponent_bans`) and the team's "
        "`flags`. Rows of the players, habits, matchup and flags answers of the window, nothing "
        "counted anew; the other answers carry the rest.",
        response_description="The draft sheet.",
    )
    def sheet(f: MatchupFilters, answers: Answers) -> SheetOut:
        pair = served(answers, Feature.matchup, MatchupOut, f)
        return sheet_service.compose(
            served(answers, Feature.players, PlayersOut, f),
            served(answers, Feature.habits, HabitsOut, f),
            pair,
            flags_of(answers, f),
        ).model_copy(update={"window": pair.window, "games": pair.games})


def _record_routes(r: APIRouter) -> None:
    @r.get(
        "/history",
        summary="List one team's series and games with their drafts",
        description="Decision: what this team played and drafted, game by game; with `opponent` "
        "the meetings of two teams.\n\n"
        "Series newest first, each with its date, opponent, score and games: side, result, "
        "picks and bans of both teams. `window` defaults to all games. `opponent`, `champion` "
        "(picked or banned by either team), `patch`, `player` (a `players` value of /filters), "
        "`side`, `game_number` and `result` (won or lost) keep only the games that match. `how` "
        "says what the team did with `champion`: with the same window, side and game the list "
        "holds exactly the games a count of /habits holds. `player` with `champion` keeps the "
        "games he played that champion. Each game lists its draft steps, "
        "both teams in order. "
        "`record` and `series_record` count what is listed. "
        f"{HISTORY_NOTE}",
        response_description="The series, newest first.",
    )
    def history(f: HistoryFilters, found: HistoryCutFilter, answers: Answers) -> HistoryOut:
        out = served(answers, Feature.history, HistoryOut, f)
        return history_service.cut(out, history_service.Cut(*found))

    @r.get(
        "/replay/{series}",
        summary="Replay one series' drafts against the board's call",
        description="Decision: would the board have named what this team took, step by step?\n\n"
        "`series` is the `key` of a /history row with `replay` true. Each game of the series "
        "with the team's draft steps: the five names the board showed before the step (scored "
        "on data from before the series), what the team took, whether it was among them and the "
        "running hit count of the series. The lists repeat (`ban_in_list`, `pick_in_list` in "
        "/api/accuracy). A key without a replay: 404.",
        response_description="The replay.",
    )
    def replay(
        team: Team,
        policy: Policy,
        answers: Answers,
        series: Annotated[
            str,
            Path(
                max_length=80,
                description="A series key from /history, `date-team-team`.",
                examples=["2026-03-12-example-esports-sample-gaming"],
            ),
        ],
    ) -> ReplayOut:
        policy.team(team)
        return ReplayOut.model_validate(
            answers.read(Feature.replay, AnswerKey.for_series(team, series))
        )
