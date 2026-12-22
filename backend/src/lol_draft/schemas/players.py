from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.common import LevelClock
from lol_draft.schemas.enums import AccuracyKind, PoolSource, Role, TraitKey
from lol_draft.schemas.window import Windowed


class PoolChampion(Out):
    """One champion of a player's pool in scope."""

    champion: str = Field(description="Champion name.")
    games: Share = Field(
        description="count = the player's games on it; total = the player's games."
    )
    won: Share = Field(description="count = wins on it; total = games on it.")
    open_picked: Share | None = Field(
        default=None,
        description="Signature pick, a record (too few games to test): count = the player's "
        "games he picked it; total = his games where it was in his team's decayed pool "
        "(half-life 20 games) and open (banned by neither team, not locked by an earlier game of "
        "the series). Null outside `champions` of a lineup or also-played player.",
    )


class Trait(Out):
    """One measure of the player over their games in scope, beside the league in the role."""

    trait: TraitKey = Field(
        description="vision_per_min: vision score per minute; wards_cleared_per_min: wards "
        "cleared per minute; damage_share: share of the team's damage to champions (0 to 1); "
        "cs_per_min_15: creeps per minute at 15:00; cs_diff_N, xp_diff_N, gold_diff_N: creeps, "
        "experience and net worth minus the lane opponent's at minute N (10, 15, 20). `test` is "
        "trait_<trait> in /api/accuracy: it repeats when the player's value in one event "
        "ranks the same at his next event beyond his win share."
    )
    kind: AccuracyKind = Field(
        description="trait_<trait>: the row of this `kind` in /api/accuracy says whether the "
        "player's value repeats."
    )
    value: float = Field(
        description="The player's mean over `played.count` games in scope, 3 decimals."
    )
    league: float = Field(
        description="The mean over the window's players in the same role in games the team did "
        "not play (their games with the measure), 3 decimals; a lead is about 0 there."
    )
    rank: int = Field(
        description="1 = highest value among the window's players in the role with 8+ games of "
        "the measure; the player's own value is placed among them."
    )
    ranked: int = Field(description="Players in the role with 8+ games of the measure.")
    played: Share = Field(
        description="count = the player's games with the measure; total = the player's games in "
        "scope."
    )


class Player(Out):
    """One player of the team, with their champion pool in scope."""

    name: str = Field(description="Player name as the data gives it.")
    role: Role | None = Field(description="The player's role; null when none could be voted.")
    played: Share = Field(
        description="count = the games he played for the team, in any role (one he was listed for "
        "and sat out is left out); total = the team's games."
    )
    source: PoolSource = Field(
        description="Where the pool comes from: pro_games, the player's games in the data "
        "(scrims are not in it)."
    )
    pool_games: int = Field(description="The games the pool counts: `count` of `played`.")
    champions: list[PoolChampion] = Field(description="Most games first (ties by name).")
    rookie: bool = Field(
        description="True in their first 15 pro games, and not only cut off by the data start."
    )
    traits: list[Trait] = Field(
        default=[],
        description="The player's measures, in the order of `trait`; empty for players outside "
        "the lineup or without a role, and a measure with no game is left out.",
    )
    levels: list[LevelClock] = Field(
        default=[],
        description="When they reached level 6, 11 and 16, over their games in every role "
        "(/economy counts one role); empty without a game with in-game "
        "detail and for players outside the lineup.",
    )
    before: list[PoolChampion] = Field(
        default=[],
        description="A lineup player who is new this split (no game for the team before the "
        "latest event in scope, though the team had an earlier one): his champions with other "
        "teams, most games first (history, never a forecast); `games` total = his games for "
        "them. Empty for every other player.",
    )


class PlayersOut(Windowed):
    """The team's lineup: per role the player of its latest game in scope, with pools."""

    players: list[Player] = Field(description="One per role, top to support.")
    also_played: list[Player] = Field(
        description="Players of the team's last five games who are not in the lineup, by name."
    )
    event: str | None = Field(
        description="The event of the team's latest game in scope. Null with `player`, `role` or "
        "`champion`: the cut cannot narrow it."
    )
