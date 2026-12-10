from pydantic import Field

from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import HealthStatus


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


class FilterEntry(Out):
    """One season, event or patch value the team has games in."""

    value: str = Field(
        description='The value to send back as a query parameter: a season ("2026"), an '
        'event name or a patch ("16.14").'
    )
    games: int = Field(description="The team's games with this value, before the data cut.")


class Filters(Out):
    """The windows a team can be scouted in: every list newest first."""

    seasons: list[FilterEntry] = Field(
        description="Seasons with the team's games, newest first (by latest game)."
    )
    events: list[FilterEntry] = Field(
        description="Events with the team's games, newest first (by latest game)."
    )
    patches: list[FilterEntry] = Field(
        description="Patches with the team's games, newest first (by latest game)."
    )
    windows: list[FilterEntry] = Field(
        default=[],
        description="The values of the `window` parameter, the same in the VALORANT app: the "
        'meta window when there is one, "all", then each season year and each event slug, newest '
        "first, with games.",
    )
    meta: FilterEntry | None = Field(
        default=None,
        description='The meta window, e.g. "patches-16.8-16.10": the team\'s latest patches until '
        "10 games, every team's games on those patches. The default window of the draft routes; "
        "none under 10 games.",
    )
