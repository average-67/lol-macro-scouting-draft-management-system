from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.common import LevelClock
from lol_draft.schemas.enums import AccuracyKind, NumberKey, PoolSource, Role, TraitKey
from lol_draft.schemas.window import Windowed


class EventShare(Out):
    """One number of one event."""

    event: str = Field(description="Event name.")
    share: Share = Field(description="The number over the games of that event.")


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
    open_by_event: list[EventShare] = Field(
        default=[],
        description="`open_picked` of each event with such a game, the latest last. Filled for "
        "the player's most played champion only.",
    )


class Trait(Out):
    """One measure of the player over their games in scope, beside the league in the role."""

    trait: TraitKey = Field(
        description="vision_per_min: vision score per minute; wards_cleared_per_min: wards "
        "cleared per minute; damage_share: share of all damage the team dealt (0 to 1); "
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


class PlayerNumber(Out):
    """One plain number of the player, beside the league in the role."""

    number: NumberKey = Field(
        description="kills, deaths, assists: per game; gold_per_min and damage_taken_per_min: per "
        "minute; kill_share: the team's kills he made or helped with (0 to 1); enemy_half: his "
        "time on the enemy half of the map (0 to 1)."
    )
    value: float = Field(description="His mean over `games`, 3 decimals.")
    league: float = Field(
        description="The mean over the window's players in the role in games the team did not "
        "play, 3 decimals."
    )
    games: int = Field(description="His games with the number.")


class AssistPair(Out):
    """How often one player of the lineup helps another to a kill."""

    killer: str = Field(description="Who got the kill.")
    assister: str = Field(description="Who helped.")
    kills: Share = Field(
        description="count = kills with this help; total = the killer's kills in these games."
    )


class Stay(Out):
    """How long one player has been in the team's games of the scope."""

    name: str = Field(description="Player name as the data gives it.")
    role: Role = Field(description="The role he played most.")
    first: str = Field(description="Date of his first game for the team in scope, YYYY-MM-DD.")
    last: str = Field(description="Date of his last one, YYYY-MM-DD.")
    games: Share = Field(description="count = his games; total = the team's games.")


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
    champions: list[PoolChampion] = Field(description="Most games first (ties by name).")
    rookie: bool = Field(
        description="True in their first 15 pro games, and not only cut off by the data start."
    )
    traits: list[Trait] = Field(
        default=[],
        description="The player's measures, in the order of `trait`; empty for players outside "
        "the lineup or without a role, and a measure with no game is left out.",
    )
    numbers: list[PlayerNumber] = Field(
        default=[],
        description="Plain numbers in the order of `number`, a record and never a forecast; "
        "empty for players outside the lineup, and a number with no game is left out.",
    )
    levels: list[LevelClock] = Field(
        default=[],
        description="When they reached level 6, 11 and 16, over their games in every role "
        "(/economy counts one role); empty without a game with in-game "
        "detail and for players outside the lineup.",
    )
    before: list[PoolChampion] = Field(
        default=[],
        description="A lineup player with at least as many games for other teams before he joined "
        "as for this one: his champions with them, most games first (history, never a forecast); "
        "`games` total = his games for them. Empty for every other player.",
    )
    before_teams: list[str] = Field(
        default=[], description="The teams of `before`, by slug, the latest first."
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
    assists: list[AssistPair] = Field(
        description="Who helps whom to a kill, for every two players of the lineup with one. "
        "Empty with `player`, `role` or `champion`."
    )
    roster: list[Stay] = Field(
        description="Everyone who played for the team in scope, top to support, the latest "
        "first. Empty with `player`, `role` or `champion`."
    )
