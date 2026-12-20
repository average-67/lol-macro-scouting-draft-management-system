from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.drafter import Option, StepOptions
from lol_draft.schemas.enums import Role
from lol_draft.schemas.rating import BoardWin
from lol_draft.schemas.rules import SeriesState
from lol_draft.schemas.window import Window


class LaneMatch(Out):
    """Expected lane gold at 15:00 between two picked laners: a lane fact, not a win chance."""

    role: Role = Field(description="top, jungle, mid, bot or support.")
    champions: dict[str, str] = Field(
        description="Team slug -> its champion in this role; the series' first team first."
    )
    edge_gold: int = Field(
        description="Expected lane gold lead at 15:00 of the first team's champion; negative "
        "when it is expected behind."
    )
    rank: int = Field(
        description="1 = the matchup where the first team's champion is expected furthest ahead "
        "among the matchups listed, so the last is the weakest; ties keep the role order."
    )
    met: Share = Field(
        description="count = meetings where the first team's champion was ahead at 15:00; "
        "total = meetings of the two in this role."
    )


# no patch or season cut: a patch-only league list added under 1 point in the 2026 test
class CountsWindow(Out):
    """What the draft lists count: the latest league games and each player's and team's last."""

    window: Window = Field(
        description="The league window counted: kind `meta`, `patches` its first and last patch, "
        "`key` the range as team routes take it."
    )
    league_games: int = Field(description="League games in the meta window (the latest 60).")
    patches: dict[str, int] = Field(
        description="Patch -> league games counted on it, most games first."
    )
    player_games: int = Field(description="Each player's latest games counted (80).")
    team_games: int = Field(description="Each team's latest games counted for its habits (15).")


class Board(Out):
    """The live draft board: series state, both lineups and the lists for the step to come."""

    state: SeriesState = Field(description="Where the series and the current game stand.")
    lineups: dict[str, dict[Role, str]] = Field(
        description="Team slug -> role -> the player of the team's latest game in that role; "
        "their pools are in /api/teams/{team}/players."
    )
    win: BoardWin | None = Field(
        default=None,
        description="The first team's chance of winning a game against the second, from their "
        "ratings and the side, before the draft; null when either team has under 10 rated "
        "games or it is not calibrated.",
    )
    options: StepOptions | None = Field(
        default=None,
        description="Lists for the team acting next: our options when options.team is the "
        "series' first team, else the forecast of the other team. Null when no step is next.",
    )
    seen_this_split: list[str] = Field(
        default=[],
        description="Champions picked or banned in the two teams' current league splits, "
        "sorted; any other champion is new this split (context, never an edge).",
    )
    lanes: list[LaneMatch] = Field(
        default=[],
        description="This game's lanes where both laners are picked, top to support.",
    )
    window: CountsWindow | None = Field(
        default=None, description="What the lists count; null when options is null."
    )


class Forecast(Out):
    """Before the draft: the team's likeliest first bans and first picks."""

    bans: list[Option] = Field(description="Likeliest bans at the first step, best first, 5.")
    first_picks: list[Option] = Field(
        description="Likeliest first picks over all five roles, best first, 5, each champion once."
    )
