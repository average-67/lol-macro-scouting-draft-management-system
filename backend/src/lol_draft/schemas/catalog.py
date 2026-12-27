from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import HealthStatus, MarkerKind, Role, WindowKind
from lol_draft.schemas.window import Windowed


# shared with the VALORANT app: the count is `played` in both
class HealthOut(Out):
    """Whether the API has data, up to which event, over how much, from which export."""

    status: HealthStatus = Field(
        description='"ok" when the app database holds games, "no_data" when the export found none.'
    )
    data_cut: str = Field(
        description="The event of the latest game in the data, a window label (never a date): "
        'every answer counts games up to it; "" with no data.'
    )
    teams: int = Field(description="Teams available to scout, as listed by /api/teams.")
    played: int = Field(description="Valid games in the data, all leagues.")
    export_version: str = Field(
        description="Version of the app database's layout, written by `lol-draft export`."
    )


# stored in the app database as `catalog_teams`; the profile fields are added when served
class TeamRow(Out):
    """One team with games before the data cut, as exported."""

    slug: str = Field(description="Name slug, lower case with hyphens.")
    name: str = Field(description="Display name.")
    season: int | None = Field(description="The team's latest season (year) with games.")
    events: list[str] = Field(
        description="Events (tournaments) the team played in that season, in date order."
    )
    played: int = Field(description="The team's games in that season.")
    competition: str = Field(description="As in `TeamEntry`.")
    all_games: int = Field(description="As in `TeamEntry`.")
    series: int = Field(description="Series the team played, over all seasons.")
    series_won: int = Field(description="Of those, series it won.")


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


class PlayerPlace(Out):
    """Where one player is from."""

    country: str | None = Field(default=None, description="ISO 3166 code in lower case, e.g. br.")
    region: str | None = Field(
        default=None, description='Where the player is from, for filters, e.g. "Brazil", "Europe".'
    )


class PlayerPlacesOut(Out):
    """Players' countries and regions: handle -> place."""

    source: str = Field(description="Where the places come from, with its licence.")
    fetched: str = Field(description="Date of the snapshot, YYYY-MM-DD.")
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


class WindowEntry(Out):
    """One window value (`all`, a season, an event or a patch range) with the team's games in it."""

    value: str = Field(
        description='The value to send back as `window` (a season "2026", an event slug, a patch '
        'range "patches-16.12-16.15" or "2026~patches-16.12-16.15").'
    )
    played: int = Field(description="The team's games in the window, before the data cut.")
    kind: WindowKind = Field(description="What the window is; `meta` is the default patch range.")
    first: str | None = Field(
        description="Date (YYYY-MM-DD) of the team's earliest game in the window; null when no "
        "game of it has a start time."
    )
    last: str | None = Field(
        description="Date (YYYY-MM-DD) of the team's latest game in the window; null as `first`."
    )

    also: list[str] = Field(
        default=[],
        description="Other `window` keys that name exactly the same games, e.g. the season- and "
        "event-scoped forms of a bare patch range; every route accepts them and answers with "
        "this window's answer. Sorted; empty when there are none.",
    )


class PatchEntry(Out):
    """One patch the team played, with its games."""

    patch: str = Field(description='The patch, e.g. "16.14": a start or end of a patch range.')
    played: int = Field(description="The team's games on this patch.")
    seasons: list[str] = Field(
        description="Sorted, unique season window keys for listed seasons with the team's games "
        "on this patch."
    )
    events: list[str] = Field(
        description="Sorted, unique event window keys (slugs from `Filters.windows`) for listed "
        "events with the team's games on this patch."
    )


# stored per team (feature `filters`): the windows the export writes answers for. Never served
# as it is: `FiltersOut` is the part a client needs.
class Filters(Windowed):
    """The windows a team can be scouted in."""

    seasons: list[WindowEntry] = Field(
        description="Seasons with the team's games, newest first (by latest game)."
    )
    events: list[WindowEntry] = Field(
        description="Events with the team's games, newest first (by latest game); `value` is the "
        "event name, its `window` key is the slug in `windows`."
    )
    patches: list[PatchEntry] = Field(description="The patches the team played, oldest first.")
    leagues: list[ValueGames] = Field(
        default=[], description="Leagues of the team's games, most games first, as `games.league`."
    )
    players: list[ValueGames] = Field(
        default=[], description="Who played for the team, most games first (ties by name)."
    )
    markers: list[Marker] = Field(default=[], description="Patch and roster changes, oldest first.")
    windows: list[WindowEntry] = Field(
        description="Every valid `window` value, the same in the VALORANT app: the meta window "
        "when there is one, `all`, each season and each event, then the served patch ranges "
        '("patches-<a>-<b>", "<season>~patches-<a>-<b>", "<event>~patches-<a>-<b>") latest '
        "first, with games. Send nothing else.",
    )
    meta: WindowEntry | None = Field(
        default=None,
        description='The meta window, e.g. "patches-16.8-16.10": the team\'s latest patches until '
        "10 games, every team's games on those patches. The default window of the draft routes; "
        "none under 10 games.",
    )
    unavailable: list[WindowEntry] = Field(
        default=[],
        description="Patch ranges between two patches the team played that are not served: under "
        "10 games or over 3 of the team's patches. A request for one is a 404 "
        "`window_not_found`.",
    )


class ValueGames(Out):
    """One value a filter takes, with the team's games it keeps."""

    value: str = Field(description="Send it back as `window`, `patch`, `player` or `opponent`.")
    games: int = Field(description="The team's games with it, before the data cut.")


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

    seasons: list[ValueGames] = Field(
        description="Seasons (`window`), newest first (by latest game)."
    )
    events: list[ValueGames] = Field(
        description="Events (`window`, the event slug), newest first (by latest game)."
    )
    patches: list[ValueGames] = Field(
        description='Patches the team played, oldest first, e.g. "16.14": the `patch` of '
        "/history, or the ends of a patch range `window` such as "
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
    ranges: list[str] = Field(
        description="Every patch-range `window` the routes answer for this team, bare "
        '("patches-16.12-16.15") or inside a season or event ("2026~patches-16.12-16.15"), with '
        "the other keys of the same games: a range not listed here is 404 `window_not_found`."
    )
    opponents: list[ValueGames] = Field(
        description="Teams `opponent` answers 200 for in `window`, by slug, with the team's "
        "games against it (0 when never met); one not listed gives 422 `invalid_opponent`."
    )
