from pydantic import Field

from lol_draft.schemas.base import Out, WindowUsed
from lol_draft.schemas.enums import HealthStatus, Side, WindowKind


# shared with the VALORANT app, `games` there `maps`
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
    games: int = Field(description="Valid games in the data, all leagues.")
    export_version: str = Field(
        description="Version of the app database's layout, written by `lol-draft export`."
    )


class TeamEntry(Out):
    """One team with games before the data cut: the slug every other route takes."""

    slug: str = Field(
        description='Name slug, lower case with hyphens, e.g. "example-esports": the team key '
        "in every path, query and body."
    )
    name: str = Field(description="Display name.")
    season: int | None = Field(description="The team's latest season (year) with games.")
    events: list[str] = Field(
        description="Events (tournaments) the team played in that season, in date order, "
        "latest last."
    )
    games: int = Field(description="The team's games in that season.")


class ChampionEntry(Out):
    """A champion seen in any draft, with the key of its Data Dragon square icon."""

    name: str = Field(description='Champion name as the data spells it, e.g. "Kai\'Sa".')
    icon: str = Field(
        description='Data Dragon square icon key, e.g. "Kaisa": the file name of '
        "img/champion/{icon}.png."
    )


class WindowEntry(Out):
    """One window value (`all`, a season, an event or a patch range) with the team's games in it."""

    value: str = Field(
        description='The value to send back as `window` (a season "2026", an event slug, a patch '
        'range "patches-16.12-16.15" or "2026~patches-16.12-16.15").'
    )
    games: int = Field(
        description="The team's games in the window, before the data cut: 2 or more."
    )
    kind: WindowKind = Field(description="What the window is; `meta` is the default patch range.")


class ServedWindow(WindowEntry):
    """A window the routes answer for, with the other keys for the same games."""

    also: list[str] = Field(
        default=[],
        description="Other `window` keys that name exactly the same games, e.g. the season- and "
        "event-scoped forms of a bare patch range; every route accepts them and answers with "
        "this window's answer. Sorted; empty when there are none.",
    )


class PatchEntry(Out):
    """One patch the team played, with its games."""

    patch: str = Field(description='The patch, e.g. "16.14": a start or end of a patch range.')
    games: int = Field(description="The team's games on this patch: 2 or more.")
    seasons: list[str] = Field(
        description="Sorted, unique season window keys for listed seasons with the team's games "
        "on this patch."
    )
    events: list[str] = Field(
        description="Sorted, unique event window keys (slugs from `Filters.windows`) for listed "
        "events with the team's games on this patch."
    )


class OpponentEntry(Out):
    """A team the opponent routes answer 200 for in the window."""

    team: str = Field(description="The opponent's name slug: the `opponent` value to send.")
    games: int = Field(
        description="The team's games against it in the window; 0 under 2 (never met, or one "
        "game: too few to publish). From 2, draft-habits lists the bans aimed at it."
    )


class SideCount(Out):
    """One side the side filter answers for in the window, with the games it counts."""

    side: Side = Field(description="The `side` value to send.")
    games: int = Field(description="The team's games on that side in the window: 2 or more.")


class GameNumberCount(Out):
    """One game of the series the game_number filter answers for, with the games it counts."""

    game_number: int = Field(description="The `game_number` value to send, 1-5.")
    games: int = Field(
        description="The team's games at that place in a series in the window: 2 or more."
    )


class Filters(Out):
    """The windows a team can be scouted in."""

    seasons: list[WindowEntry] = Field(
        description="Seasons with the team's games, newest first (by latest game)."
    )
    events: list[WindowEntry] = Field(
        description="Events with the team's games, newest first (by latest game); `value` is the "
        "event name, its `window` key is the slug in `windows`."
    )
    patches: list[PatchEntry] = Field(
        description="The patches the team played with 2 or more games, oldest first."
    )
    windows: list[ServedWindow] = Field(
        default=[],
        description="Every valid `window` value, the same in the VALORANT app: the meta window "
        "when there is one, `all`, each season and each event, then the served patch ranges "
        '("patches-<a>-<b>", "<season>~patches-<a>-<b>", "<event>~patches-<a>-<b>") latest '
        "first, with games. Send nothing else.",
    )
    meta: ServedWindow | None = Field(
        default=None,
        description='The meta window, e.g. "patches-16.8-16.10": the team\'s latest patches until '
        "10 games, every team's games on those patches. The default window of the draft routes; "
        "none under 10 games.",
    )
    unavailable: list[WindowEntry] = Field(
        default=[],
        description="Patch ranges between two patches the team played that are not served: under "
        "10 games, over 3 of the team's patches, held back because they would differ from a "
        "served window by one game, or with their draft answers under the privacy floor. A "
        "request for one is a 404 `window_not_found`. A range whose count would give one game "
        "back is not listed.",
    )
    window: WindowUsed | None = Field(
        default=None,
        description="The window the lists below count: the `window` sent, else the default of "
        "the team routes. Set in every answer.",
    )
    opponents: list[OpponentEntry] = Field(
        default=[],
        description="Every team an `opponent` answers 200 for in the window (matchup, sheet, "
        "draft-habits), by slug; empty for a last-N window. A team not listed gives 422 "
        "`invalid_opponent`.",
    )
    sides: list[SideCount] = Field(
        default=[],
        description="The sides players and draft-habits answer for in the window, blue first; "
        "one not listed gives 404 (`no_games_in_window` or `below_privacy_floor`).",
    )
    game_numbers: list[GameNumberCount] = Field(
        default=[],
        description="The games of the series players and draft-habits answer for in the window, "
        "in order; one not listed gives 404.",
    )
    macro_sides: list[SideCount] = Field(
        default=[],
        description="The sides objectives and economy answer for in the window, counted over "
        "their games of 10:00 or longer, blue first; one not listed gives 404.",
    )
