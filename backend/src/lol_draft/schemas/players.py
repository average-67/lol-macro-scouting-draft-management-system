from pydantic import Field

from lol_draft.core.evidence import Claimed, Rate
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import PlayerTag, Role, TraitKey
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


class Trait(Claimed):
    """One measure of the player over his games in scope, beside the league in his role."""

    trait: TraitKey = Field(
        description="vision_per_min: vision score per minute; wards_cleared_per_min: wards "
        "cleared per minute; damage_share: share of the team's damage to champions (0 to 1); "
        "cs_per_min_15: creeps per minute at 15:00; cs_diff_N, xp_diff_N, gold_diff_N: creeps, "
        "experience and net worth minus the lane opponent's at minute N (10, 15, 20). `test` is "
        "trait_<trait> in /api/reference: it repeats when the player's value in one event "
        "ranks the same at his next event beyond his win share."
    )
    value: float = Field(
        description="The player's mean over `played.x` games in scope, 3 decimals."
    )
    league: float = Field(
        description="The mean over the window's players in the same role on other teams "
        "(their games with the measure), 3 decimals."
    )
    rank: int = Field(
        description="1 = highest value among the window's players in the role with 8+ games of "
        "the measure; the player's own value is placed among them."
    )
    ranked: int = Field(description="Players in the role with 8+ games of the measure.")
    played: Rate = Field(
        description="x = the player's games with the measure; n = the player's games in scope."
    )


class Player(Claimed):
    """One player of the team, with their champion pool in scope.

    `evidence` is history: the pool is counted from the record, no held-out test stands behind it.
    """

    name: str = Field(description="Player name as the data gives it.")
    role: Role | None = Field(description="The player's role; null when none could be voted.")
    played: Rate = Field(description="x = the player's games for the team; n = the team's games.")
    thin: bool = Field(description="True under 8 games: most picks will be outside this pool.")
    champions: list[PoolChampion] = Field(description="Most games first (ties by name).")
    career: int | None = Field(description="Pro games in the data, any team; null when unknown.")
    rookie: bool = Field(
        description="True in their first 15 pro games, and not only cut off by the data start."
    )
    traits: list[Trait] = Field(
        default=[],
        description="The player's measures, in the order of `trait`; empty for players outside "
        "the lineup or without a role, and a measure with no game is left out.",
    )
    before: list[PoolChampion] = Field(
        default=[],
        description="A new_this_split lineup player's champions with other teams, most games "
        "first (history, never a forecast); `games` n = his games for them, `pool` as in "
        "`champions`. Empty for every other player.",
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
