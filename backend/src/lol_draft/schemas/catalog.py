from datetime import datetime

from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import HealthStatus, MarkerKind, Role
from lol_draft.schemas.window import Windowed


class HealthOut(Out):
    """Whether the API has data, up to which event and over how much."""

    status: HealthStatus = Field(
        description='"ok" when the database holds games, "no_data" when it holds none.'
    )
    data_cut: str = Field(
        description="The event of the latest game in the data, a window label (never a date): "
        'every answer counts games up to it; "" with no data.'
    )
    teams: int = Field(description="Teams available to scout, as listed by /api/teams.")
    played: int = Field(description="Valid games in the data, all leagues.")


class TeamEntry(Out):
    """One team with games before the data cut: the slug every other route takes."""

    slug: str = Field(
        description='Name slug, lower case with hyphens, e.g. "example-esports": the team key '
        "in every path, query and body."
    )
    name: str = Field(description="Display name.")
    tag: str = Field(description='Team tag for the badge, e.g. "C9"; empty when no source has one.')
    competition: str = Field(description='Home league of its latest games, e.g. "LCS".')
    games: int = Field(description="The team's games in its latest season.")
    season: int | None = Field(description="That latest season (year) with games, null if none.")
    all_games: int = Field(description="The team's games over all seasons.")
    series: Share = Field(
        description="count = series won (more games won than lost); total = series played, over "
        "all seasons."
    )
    detail: bool = Field(
        description="Whether any of its games has in-game detail; false: results and drafts only, "
        "so /objectives, /economy, /items and /maps have nothing for it."
    )
    country: str | None = Field(default=None, description="ISO 3166 code in lower case, e.g. us.")
    region: str | None = Field(
        default=None, description='Where the team is from, for filters, e.g. "Korea", "Europe".'
    )
    colour: str | None = Field(default=None, description="Badge colour, #rrggbb.")
    ink: str | None = Field(default=None, description="Text colour on the badge, #rrggbb.")
    logo: str | None = Field(
        default=None, description="Path of the team's logo on this host; null: show the badge."
    )
    logo_dark: str | None = Field(
        default=None, description="Path of the logo for a dark background, when it has one."
    )


class PlannedTeam(Out):
    """One team of a planned match."""

    slug: str = Field(description="Name slug; it is in /api/teams only when the app follows it.")
    name: str = Field(description="Display name.")


class PlannedMatch(Out):
    """A match on the calendar that is not played yet."""

    starts_at: datetime = Field(description="Planned start, UTC.")
    league: str = Field(description='The league, e.g. "LEC".')
    teams: list[PlannedTeam] = Field(description="The two teams.")
    best_of: int | None = Field(description="Games at most in the series; null when not known.")


class PlayerPlace(Out):
    """Where one player is from."""

    country: str | None = Field(default=None, description="ISO 3166 code in lower case, e.g. br.")
    region: str | None = Field(
        default=None, description='Where the player is from, for filters, e.g. "Brazil", "Europe".'
    )


class PlayerPlacesOut(Out):
    """Players' countries and regions: handle -> place."""

    source: str = Field(description="Where the places come from, with its licence.")
    players: dict[str, PlayerPlace] = Field(
        description="Player handle in lower case -> country and region; a player without either "
        "is left out."
    )


class ChampionEntry(Out):
    """A champion seen in any draft, with the key of its Data Dragon square icon."""

    name: str = Field(description='Champion name as the data spells it, e.g. "Kai\'Sa".')
    icon: str = Field(
        description='Data Dragon square icon key, e.g. "Kaisa": the file name of '
        "img/champion/{icon}.png."
    )
    roles: list[Role] = Field(
        description="Roles the league plays it in, each with over 10% of its picks, most first; "
        "empty: banned only."
    )


class ValueGames(Out):
    """One value a filter takes, with the team's games it keeps."""

    value: str = Field(description="Send it back as `window`, `patch`, `player` or `opponent`.")
    games: int = Field(description="The team's games with it, before the data cut.")


class WindowGames(ValueGames):
    """One season, event or patch, and how much of it has more than its results."""

    detail: int = Field(description="Those of `games` with in-game detail; 0: results only.")


class Marker(Out):
    """A change in the team's history, to draw on a window strip."""

    kind: MarkerKind = Field(
        description="`patch`: the team's first game on a new patch; "
        "`roster`: a player not in the game before."
    )
    date_key: str = Field(
        description="The day of the team's first game after the change, YYYY-MM-DD."
    )
    value: str = Field(description="The patch number (`16.14`) or the new player's name.")


class FiltersOut(Windowed):
    """The values the filters of one team take."""

    seasons: list[WindowGames] = Field(
        description="Seasons (`window`), newest first (by latest game)."
    )
    events: list[WindowGames] = Field(
        description="Events (`window`, the event slug), newest first (by latest game)."
    )
    patches: list[WindowGames] = Field(
        description="The patches the team played in the seasons or events of `window`, newest "
        'first, e.g. "16.14": the `patch` of /history, and the ends of a patch range such as '
        '"patches-16.12-16.15".'
    )
    leagues: list[ValueGames] = Field(
        description="Leagues of the team's games, most games first: the `league` of "
        "/champions/presence."
    )
    players: list[ValueGames] = Field(
        description="Who played for the team (`player`: a row filter), most games first."
    )
    markers: list[Marker] = Field(
        description="Patch changes (`value` the new patch) and roster changes (`value` the new "
        "player) in the team's games, oldest first, by `date_key` (the day)."
    )
    opponents: list[ValueGames] = Field(
        description="Teams `opponent` answers 200 for in `window`, by slug, with the team's "
        "games against it (0 when never met); one not listed gives 422 `invalid_opponent`."
    )
