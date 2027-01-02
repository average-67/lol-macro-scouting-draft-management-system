from typing import Annotated

from fastapi import APIRouter, Path, Query

from lol_draft.api.deps import (
    Applicable,
    Data,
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
from lol_draft.api.params import Gone, SeriesKey, Team
from lol_draft.api.policy import Filters, Matchup
from lol_draft.api.responses import problem
from lol_draft.core.errors import NotFound
from lol_draft.core.numbers.evidence import HISTORY_NOTE
from lol_draft.core.numbers.part import WHOLE, Part
from lol_draft.schemas.champions.champions import ChampionsOut
from lol_draft.schemas.champions.draft_habits import HabitsOut
from lol_draft.schemas.champions.items import ItemsOut
from lol_draft.schemas.enums import ErrorCode, MapKind, MapPhase
from lol_draft.schemas.game.economy import EconomyOut
from lol_draft.schemas.game.maps import MapOut
from lol_draft.schemas.game.objectives import ObjectivesOut
from lol_draft.schemas.lines import LinesOut
from lol_draft.schemas.matches.history import HistoryOut
from lol_draft.schemas.matches.one_game import OneGameOut
from lol_draft.schemas.matches.replay import ReplayOut
from lol_draft.schemas.matchup.flags import FlagsOut
from lol_draft.schemas.matchup.matchup import MatchupOut
from lol_draft.schemas.matchup.sheet import SheetOut
from lol_draft.schemas.players import PlayersOut
from lol_draft.schemas.window import Windowed
from lol_draft.services.champions import champions as champions_service
from lol_draft.services.champions import items as items_service
from lol_draft.services.game import economy as economy_service
from lol_draft.services.live.answers import (
    CHAMPIONS,
    ECONOMY,
    HABITS,
    HISTORY,
    ITEMS,
    MAPS,
    MATCHUP,
    OBJECTIVES,
    PLAYERS,
    Question,
    Topic,
)
from lol_draft.services.live.dataset import Dataset
from lol_draft.services.matches import history as history_service
from lol_draft.services.matches.rows import team_games
from lol_draft.services.matchup import flags as flags_service
from lol_draft.services.matchup import lines as lines_service
from lol_draft.services.matchup import sheet as sheet_service
from lol_draft.services.players import players as players_service

ERRORS = problem(
    404,
    "unknown team or window, or no game for it (`no_games_in_window`: the cut that "
    "emptied the answer is named: `side`, `game_number`, `opponent` or `phase` when sent; "
    "`no_round_detail`: the team has games in the window but none with in-game detail, as "
    "objectives, economy, items and the maps need).",
    ErrorCode.team_not_found,
    ErrorCode.window_not_found,
    ErrorCode.no_games_in_window,
    ErrorCode.no_round_detail,
) | problem(
    422,
    "a filter the route cannot apply (`invalid_request`, params "
    "field, reason `filter_not_applicable`), the opponent is the team (`same_team`), an "
    "opponent without games in the window (`invalid_opponent`, params team, window, reason), or "
    "a value over its length limit",
    ErrorCode.invalid_request,
    ErrorCode.invalid_opponent,
    ErrorCode.same_team,
)


def served[T: Windowed](
    data: Dataset,
    topic: Topic[T],
    f: Filters | Matchup,
    cut: Part | MapPhase | None = WHOLE,
) -> T:
    part, phase = (cut, None) if isinstance(cut, Part) else (WHOLE, cut)
    opponent = f.opponent if topic is MATCHUP else None
    found = data.answers.read(topic, Question(f.team, f.window, opponent, part, phase))
    return found.model_copy(update={"window": f.named, "games": f.games})


def flags_of(data: Dataset, f: Filters | Matchup) -> FlagsOut:
    q = Question(f.team, f.window)
    found = flags_service.build(
        data.answers.read(HABITS, q),
        data.answers.find(ECONOMY, q),
        data.answers.find(OBJECTIVES, q),
        data.answers.read(PLAYERS, q),
        [
            r.first_pick
            for r in team_games(data.answers.store, f.window)
            if r.team == f.team and r.after_loss
        ],
    )
    return flags_service.only_tested(found, data.accuracy.rows).model_copy(
        update={"window": f.named, "games": f.games}
    )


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
        "and side the pools count only those games. With `player`, `role` or `champion` only those "
        "rows come back (`champion`: the pool rows on it); `event` "
        "is then null.",
        response_description="The lineup and pools.",
    )
    def players(
        f: TeamFilters,
        part: PartFilter,
        data: Data,
        cuts: RowCutFilter,
    ) -> PlayersOut:
        out = served(data, PLAYERS, f, part)
        return players_service.cut(out, cuts.player, cuts.role, cuts.champion)

    @r.get(
        "/habits",
        summary="Show how one team drafts",
        description="Decision: which champions to ban and which picks to expect from this team.\n\n"
        "Record, champions picked, banned and banned against them, first bans and picks, side and "
        "pick order choices, and how the main champions "
        "hold up by game of a Fearless series (`fearless`, the whole window only), beside "
        f"the window's games the team did not play. {HISTORY_NOTE} With game_number and side, the "
        "answer is over those games only. The bans against one opponent are in `/matchup`.",
        response_description="The draft habits.",
    )
    def habits(f: TeamFilters, part: PartFilter, data: Data) -> HabitsOut:
        return served(data, HABITS, f, part)

    @r.get(
        "/flags",
        summary="Show the calls about one team that held up",
        description="Decision: which champions to ban or protect and which strengths to play "
        "around, from calls whose held-out test passed.\n\n"
        "Every call of the team that held up on games its rule never saw: first pick after a "
        "loss (`after_loss_first_pick`), gold at 15:00 (`gd15`), vision and wards cleared, and "
        "a player's traits (`trait_*`) when he is in the top or bottom three of his role. Each "
        "flag has the numbers behind it, the league's beside them; `kind` is the row of "
        "/api/accuracy that says how sure the call is. "
        "Records that did not hold up are in the other answers, never here.",
        response_description="The flags, in the fixed order of `kind`.",
    )
    def flags(f: TeamFilters, data: Data) -> FlagsOut:
        return flags_of(data, f)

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
    def objectives(f: TeamFilters, part: SidePartFilter, data: Data) -> ObjectivesOut:
        return served(data, OBJECTIVES, f, part)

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
        f: TeamFilters,
        part: SidePartFilter,
        data: Data,
        cuts: RoleCutFilter,
    ) -> EconomyOut:
        out = served(data, ECONOMY, f, part)
        return economy_service.cut(out, cuts.player, cuts.role)

    @r.get(
        "/maps/{kind}",
        summary="Show where one team's wards, kills, deaths or jungler are",
        description="Decision: where to ward, contest and pressure on the map against this "
        "team.\n\n"
        "Spots per map cell of the map image, every cell with a spot, beside "
        "every team-game of its own leagues in the window. "
        "With `phase` the cells count only the spots of that part of the game; `phases` and "
        "`minutes` are the same in every phase. A ward map counts only the games outside 2026-01 "
        "to 2026-06 (undercounted placements): `team_games` counts them, `no_data_games` the rest. "
        "`jungler`: where the jungler stands, one place every 15 s outside the base. "
        "`jungler_kills`: where the kills happen that the jungler makes or helps with.",
        response_description="The map layer.",
    )
    def maps(
        kind: Annotated[
            MapKind, Path(description="wards, kills, deaths, jungler or jungler_kills.")
        ],
        f: TeamFilters,
        data: Data,
        phase: Annotated[
            MapPhase | None,
            Query(
                description="Only the spots of this part of the game: laning 0:00-14:00, mid "
                "14:00-25:00, late 25:00 on. None: the whole game.",
            ),
        ] = None,
    ) -> MapOut:
        return served(data, MAPS[kind], f, phase)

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
    def team_champions(f: TeamFilters, data: Data, cuts: RowCutFilter) -> ChampionsOut:
        out = served(data, CHAMPIONS, f)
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
    def items(f: TeamFilters, data: Data, cuts: RoleCutFilter) -> ItemsOut:
        out = served(data, ITEMS, f)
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
    def matchup(f: MatchupFilters, data: Data) -> MatchupOut:
        return served(data, MATCHUP, f)

    @r.get(
        "/lines",
        summary="Show the bans two teams aim at each other, with the replacements",
        description="Decision: which champions to protect and which to target against this "
        "opponent, and what the player hit would pick instead.\n\n"
        "`protect`: the opponent's most frequent bans against the team; `target`: the team's "
        "most frequent bans against the opponent (the `opponent_bans` and `team_bans` of "
        "/matchup). Each champion has the player of the current lineup whose pool holds it and "
        "his 3 likeliest open picks without it and without `gone` (`instead`). A record of past "
        "bans, never a forecast.",
        response_description="The two ban lists with their replacements.",
    )
    def lines(f: MatchupFilters, data: Data, gone: Gone = None) -> LinesOut:
        pair = served(data, MATCHUP, f)
        return lines_service.build_lines(
            data.counters, pair, f.team, f.opponent, frozenset(gone or [])
        )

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
    def sheet(f: MatchupFilters, data: Data) -> SheetOut:
        pair = served(data, MATCHUP, f)
        return sheet_service.compose(
            served(data, PLAYERS, f),
            served(data, HABITS, f),
            pair,
            flags_of(data, f),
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
    def history(f: HistoryFilters, found: HistoryCutFilter, data: Data) -> HistoryOut:
        out = served(data, HISTORY, f)
        return history_service.cut(out, history_service.Cut(*found))

    @r.get(
        "/matches/{series}/{game_number}",
        summary="Show one game: score, gold, objectives and the map",
        description="Decision: how did this game go, and where was it won?\n\n"
        "`series` is the `key` of a /history row and `game_number` one of its games. The final "
        "score of the ten players, the gold lead by minute, every objective with its time, the "
        "kills and where the players went. Places are rounded to a coarse grid of the map. A "
        "game without in-game detail has the score only. An unknown key or game: 404.",
        response_description="The game.",
    )
    def one_game(
        team: Team,
        policy: Policy,
        data: Data,
        series: SeriesKey,
        game_number: Annotated[int, Path(ge=1, le=5, description="Game of the series, 1-5.")],
    ) -> OneGameOut:
        policy.team(team)
        found = data.answers.game(team, series, game_number)
        if found is None:
            raise NotFound(
                ErrorCode.no_games_in_window, team=team, series=series, game_number=game_number
            )
        return found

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
        data: Data,
        series: SeriesKey,
    ) -> ReplayOut:
        policy.team(team)
        found = data.replays.find(team, series)
        if found is None:
            raise NotFound(ErrorCode.no_games_in_window, team=team, series=series)
        return found
