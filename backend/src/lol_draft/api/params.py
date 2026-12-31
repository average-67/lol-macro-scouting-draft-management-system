from typing import Annotated

from fastapi import Path as PathParam
from fastapi import Query
from pydantic import StringConstraints

from lol_draft.schemas.enums import GameResult, HistoryHow, Role, Side

TEAM = "Team name slug from /api/teams, e.g. example-esports. Unknown: 404."
Team = Annotated[str, PathParam(max_length=40, description=TEAM, examples=["example-esports"])]
SeriesKey = Annotated[
    str,
    PathParam(
        max_length=80,
        description="A series key from /history, `date-team-team`.",
        examples=["2026-03-12-example-esports-sample-gaming"],
    ),
]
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
Gone = Annotated[
    list[Annotated[str, StringConstraints(max_length=40)]] | None,
    Query(
        max_length=40,
        description="Champions locked by earlier games of the series (Fearless); repeat for "
        "several.",
        examples=[["Ahri", "Rumble"]],
    ),
]
WindowKey = Annotated[
    str | None,
    Query(
        max_length=100,
        description='One window: "all", a season year, an event slug or a patch range, bare '
        '("patches-16.12-16.15") or inside a season or an event ("2026~patches-16.12-16.15"), '
        "from `windows` and the available `ranges` in /api/teams/{team}/filters. None: on every "
        "team route but objectives, economy, items and the maps the `meta` window of "
        "/api/teams/{team}/filters when the team (and the opponent) has it, else the team's "
        "latest season; those, which need in-game detail, default to `all`. The answer's "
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
PlayerQuery = Annotated[
    str | None,
    Query(
        max_length=40,
        description="Only this player's rows, a `players` value of /filters; one not played: "
        "empty lists, not an error.",
    ),
]
RoleQuery = Annotated[
    Role | None,
    Query(description="Only this role's rows."),
]
ChampionQuery = Annotated[
    str | None,
    Query(
        max_length=40,
        description="Only the pool rows on this champion; players without it are left out.",
    ),
]
SideQuery = Annotated[Side | None, Query(description="Only the team's games on this side.")]
SideFilter = Annotated[
    Side | None, Query(description="Only the team's games on this side; not with game_number.")
]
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
HistoryHowCut = Annotated[
    HistoryHow | None,
    Query(
        description="With `champion`: only games where the team did this with it. `picked`, "
        "`banned`, `first_picked` and `banned_against` (the opponent banned it) are the games "
        "/habits counts; `first_clear` the games of `first_clears` in /objectives."
    ),
]
HistoryNumber = Annotated[
    int | None, Query(ge=1, le=5, description="Only this game of the series, 1-5.")
]
HistoryResult = Annotated[
    GameResult | None, Query(description="Only the team's games it won or lost.")
]
