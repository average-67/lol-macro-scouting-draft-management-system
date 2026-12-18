from pydantic import Field, computed_field

from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import HealthStatus, Side, WindowKind
from lol_draft.schemas.scope import Scoped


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


class TeamEntry(Out):
    """One team with games before the data cut: the slug every other route takes."""

    slug: str = Field(
        description='Name slug, lower case with hyphens, e.g. "example-esports": the team key '
        "in every path, query and body."
    )
    name: str = Field(description="Display name.")
    tag: str | None = Field(default=None, description='Team tag, e.g. "T1".')
    season: int | None = Field(description="The team's latest season (year) with games.")
    events: list[str] = Field(
        description="Events (tournaments) the team played in that season, in date order, "
        "latest last."
    )
    played: int = Field(description="The team's games in that season.")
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


class PlayersOut(Out):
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


THIN_WINDOW = 10  # windows under 10 games lose to the longer ones in the 2026 sweeps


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

    @computed_field(
        description="True when the window holds under 10 games: a short window predicted later "
        "picks and bans worse than a long one in the 2026 sweeps; show the count, trust it less."
    )
    @property
    def thin(self) -> bool:
        return self.played < THIN_WINDOW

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


class OpponentEntry(Out):
    """A team the opponent routes answer 200 for in the window."""

    team: str = Field(description="The opponent's name slug: the `opponent` value to send.")
    played: int = Field(
        description="The team's games against it in the window; 0 when never met. From 2, habits "
        "lists the bans aimed at it."
    )


class ValueEntry(Out):
    """One player, champion or role the team's players answer can be cut to."""

    value: str = Field(description="Send it back as `player`, `champion` or `role`.")
    played: int = Field(description="The team's games with it in the window: 2 or more.")


class SideEntry(Out):
    """One side the side filter answers for in the window, with the games it counts."""

    value: Side = Field(description="The `side` value to send.")
    played: int = Field(description="The team's games on that side in the window.")


class SliceEntry(Out):
    """One game of the series the game_number filter answers for, with the games it counts."""

    value: int = Field(description="The `game_number` value to send, 1-5.")
    played: int = Field(description="The team's games at that place in a series in the window.")


class Filters(Scoped):
    """The windows a team can be scouted in."""

    seasons: list[WindowEntry] = Field(
        description="Seasons with the team's games, newest first (by latest game)."
    )
    events: list[WindowEntry] = Field(
        description="Events with the team's games, newest first (by latest game); `value` is the "
        "event name, its `window` key is the slug in `windows`."
    )
    patches: list[PatchEntry] = Field(description="The patches the team played, oldest first.")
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
    opponents: list[OpponentEntry] = Field(
        default=[],
        description="Every team an `opponent` answers 200 for in the window (matchup, sheet, "
        "habits), by slug; in a last-N window, the latest N games of both teams. A team not "
        "listed gives 422 `invalid_opponent`.",
    )
    sides: list[SideEntry] = Field(
        default=[],
        description="The sides every route with `side` answers for in the window, blue first, "
        "counted over all games; one not listed gives 404.",
    )
    slices: list[SliceEntry] = Field(
        default=[],
        description="The games of the series `game_number` answers for in the window (players "
        "and habits), in order; one not listed gives 404.",
    )
    players: list[ValueEntry] = Field(
        default=[],
        description="Players `player` cuts /players and /economy to, most games first.",
    )
    champions: list[ValueEntry] = Field(
        default=[],
        description="Champions `champion` cuts /players to (the player's games on it, summed), "
        "most games first.",
    )
    roles: list[ValueEntry] = Field(
        default=[], description="Roles `role` cuts /players and /economy to, top to support."
    )
