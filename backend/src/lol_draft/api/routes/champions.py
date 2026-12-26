from typing import Annotated

from fastapi import APIRouter, Path, Query

from lol_draft.api.deps import CatalogDep, Counters
from lol_draft.api.responses import problem
from lol_draft.schemas.counters import LaneCounters
from lol_draft.schemas.enums import ErrorCode, Role
from lol_draft.schemas.presence import ChampionPresenceOut
from lol_draft.services.draft.lanes import champion_lanes


def router() -> APIRouter:
    r = APIRouter(prefix="/api/champions", tags=["champions"])

    @r.get(
        "/presence",
        summary="List league-wide picks and bans in a league and patch",
        description="Decision: which champions a league picks and bans on a patch, before "
        "scouting a team from it.\n\n"
        "Plain counts over every game of the league and patch in the exported data: `games` "
        "once at the top, then each champion's `picked` and `banned` games. No team and no "
        "rate. A champion can be both picked and banned in a game, so the counts do not sum "
        "to `games`.",
        response_description="The games counted and each champion's picks and bans.",
        responses=problem(
            404,
            "no such league, or no games for the patch",
            ErrorCode.league_not_found,
            ErrorCode.no_games_in_window,
            example_params={ErrorCode.no_games_in_window: {"league": "LEC", "patch": "16.1"}},
        ),
    )
    def presence(
        catalog: CatalogDep,
        league: Annotated[
            str | None,
            Query(max_length=40, description="League name; none: all leagues.", examples=["LEC"]),
        ] = None,
        patch: Annotated[
            str | None,
            Query(
                max_length=40, description="Patch, e.g. 16.1; none: all patches.", examples=["16.1"]
            ),
        ] = None,
    ) -> ChampionPresenceOut:
        return catalog.presence(league, patch)

    @r.get(
        "/{champion}/lane-counters",
        summary="List the champions stronger in lane than one champion",
        description="Decision: which champion is stronger in lane at 15:00 than a champion "
        "already shown.\n\n"
        "Champions expected to lead `champion`'s lane by 250+ gold at 15:00. The "
        "edge is mostly each champion's own lane gold in the role (shrunk toward 0 with 40 "
        "pseudo-games) plus a small matchup part from their meetings, over every league "
        "before the data cut. A lane fact, not a win chance: how often the flagged "
        "champion led its lane is the `lane_flag` test of /api/accuracy.",
        response_description="The asked champion, its role and the champions stronger in its lane.",
        responses=problem(404, "the champion has no games", ErrorCode.champion_not_found),
    )
    def lane_counters(
        champion: Annotated[
            str,
            Path(
                max_length=40, description="Champion name from /api/champions.", examples=["Ahri"]
            ),
        ],
        counters: Counters,
        role: Annotated[
            Role | None,
            Query(
                description="top, jungle, mid, bot or support; none: the role the champion is "
                "played in most.",
                examples=["mid"],
            ),
        ] = None,
    ) -> LaneCounters:
        return champion_lanes(counters, champion, role)

    return r
