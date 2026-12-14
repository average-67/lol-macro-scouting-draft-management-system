from pydantic import Field

from lol_draft.core.evidence import Rate
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import PlayerTag, Role
from lol_draft.schemas.scope import Scoped


class PoolChampion(Out):
    """One champion of a player's pool in scope."""

    champion: str = Field(description="Champion name.")
    games: Rate = Field(description="x = the player's games on it; n = the player's games.")
    won: Rate = Field(description="x = wins on it; n = games on it.")
    pool: bool = Field(
        description="True when the champion is in the player's pool as of the data cut, not the "
        "window's end: decayed score of their games (half-life 20) at least 1.5."
    )


class Player(Out):
    """One player of the team, with their champion pool in scope."""

    name: str = Field(description="Player name as the data gives it.")
    role: Role | None = Field(description="The player's role; null when none could be voted.")
    games: Rate = Field(description="x = the player's games for the team; n = the team's games.")
    thin: bool = Field(description="True under 10 games: most picks will be outside this pool.")
    champions: list[PoolChampion] = Field(description="Most games first (ties by name).")
    career: int | None = Field(description="Pro games in the data, any team; null when unknown.")
    rookie: bool = Field(
        description="True in their first 15 pro games, and not only cut off by the data start."
    )
    tags: list[PlayerTag] = Field(
        default=[],
        description="new_to_pro: the same as rookie; new_this_split: no game for the team before "
        "the latest event in scope, though the team had an earlier one. Empty when neither.",
    )


class PlayersOut(Scoped):
    """The team's lineup: per role the player of its latest game in scope, with pools."""

    players: list[Player] = Field(description="One per role, top to support.")
    also_played: list[Player] = Field(
        description="Players of the team's last five games who are not in the lineup, by name."
    )
    kept: int | None = Field(
        description="Players of the previous event's core five (5+ games) still in the latest "
        "event's core five, 0 to 5; null with no earlier event, and with `player`, `role` or "
        "`champion`."
    )
    event: str | None = Field(
        description="The event of the team's latest game in scope. Null with `player`, `role` or "
        "`champion`: the cut cannot narrow it."
    )
    stale: bool | None = Field(
        description="True when the league played a later event without them: confirm the lineup. "
        "Null with `player`, `role` or `champion`: the cut cannot narrow it."
    )
