from pydantic import Field

from lol_draft.schemas.base import Out


class PresenceEntry(Out):
    """One champion's picks and bans in the games counted."""

    champion: str = Field(description="Champion name as in /api/champions.")
    picked: int = Field(description="Games in which the champion was picked, either team.")
    banned: int = Field(description="Games in which the champion was banned, either team.")


class ChampionPresenceOut(Out):
    """League-wide picks and bans in one league and patch, no team."""

    league: str | None = Field(description="The league asked; null: all leagues.")
    patch: str | None = Field(description='The patch asked, e.g. "16.1"; null: all patches.')
    games: int = Field(description="Games counted, with a draft: the count behind every entry.")
    champions: list[PresenceEntry] = Field(
        description="Every champion picked or banned, by name; picked and banned count games."
    )
