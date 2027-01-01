from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.common import LevelClock
from lol_draft.schemas.enums import AccuracyKind, Role, WonWhen
from lol_draft.schemas.window import Windowed


class Gd15(Out):
    """The team's gold lead at 15:00 against the opponent."""

    kind: AccuracyKind = Field(
        default=AccuracyKind.gd15,
        description="The call: its row of this `kind` in /api/accuracy says whether it held up.",
    )

    gold_at_15: float | None = Field(
        description="Mean own-minus-enemy team gold at 15:00 over the games with a value; null "
        "under 2 games. The league's mean is 0 (a lead is zero-sum)."
    )
    ahead_in: Share = Field(
        description="count = games ahead in gold at 15:00; total = games with a value."
    )
    games: Share = Field(
        description="count = games with a value; total = the team's games in scope."
    )


class LadderStep(Out):
    """The team's gold lead at one checkpoint minute, beside the league's."""

    minute: int = Field(description="Game minute of the checkpoint: 5, 10, 15, 20, 25 or 30.")
    gold_diff: float | None = Field(
        description="Mean own-minus-enemy team gold at this minute over the games that reached "
        "it; null under 2 games."
    )
    league_gold_diff: float | None = Field(
        description="The same over the same leagues' games the team did not play, both sides "
        "(0: a lead is zero-sum); null under 2 games."
    )
    games: Share = Field(
        description="count = games with a value at this minute; total = the team's games in scope."
    )


class ControlWards(Out):
    """Control Wards bought per minute, read off the purchase events."""

    kind: AccuracyKind = Field(
        default=AccuracyKind.control_wards,
        description="The call: its row of this `kind` in /api/accuracy says whether it held up.",
    )

    buys_per_min: float | None = Field(
        description="The team's mean over its games with a value; null under 2 games."
    )
    league_buys_per_min: float | None = Field(
        description="Mean over the same leagues' games the team did not play; null under 2."
    )
    games: Share = Field(
        description="count = games with a value; total = the team's games in scope (10:00 or "
        "longer)."
    )


class RoleLane(Out):
    """The current player's lane gold at 15:00 in one role against the opposing laner."""

    role: Role = Field(description="The role.")
    gold_diff_15: float | None = Field(
        description="Mean gold against the opposing laner; null under 2 games."
    )
    games: int = Field(description="That player's games with a gold value at 15:00.")


class OuterPlates(Out):
    """Plates the team took from outer turrets before 14:00, per game, against the league."""

    kind: AccuracyKind = Field(
        default=AccuracyKind.outer_plates,
        description="The call: its row of this `kind` in /api/accuracy says whether it held up.",
    )

    plates_per_game: float | None = Field(
        description="Plates per game (top1, mid1, bot1 turrets; 2025 feeds name them top, mid, "
        "bot) taken before 14:00, when plates fall; null under 2 games."
    )
    league_plates_per_game: float | None = Field(
        description="The same over the same leagues' games the team did not play; null under 2."
    )
    games: Share = Field(
        description="count = games with a value; total = the team's games in scope."
    )


class PlayerLine(Out):
    """The team's current player in one role, against the league's players in that role."""

    role: Role = Field(description="The role.")
    name: str = Field(description="The player of the team's latest game in the role.")
    games: int = Field(
        description="That player's games in the role in scope; a game he sat out is not one."
    )
    cs_per_min_15: float | None = Field(
        description="Their CS per minute at 15:00; null under 2 games."
    )
    league_cs_per_min_15: float | None = Field(
        description="The players in the role over the same leagues' games the team did not "
        "play; null under 2 games."
    )
    levels: list[LevelClock] = Field(
        default=[],
        description="When they reached level 6, 11 and 16, over their games in this role only "
        "(/players counts every role); empty without a game with in-game detail.",
    )


class WonShare(Out):
    """Games won out of the games of one kind."""

    when: WonWhen = Field(
        description="ahead_15 and behind_15: the gold lead at 15:00; under_25, from_25_to_35 and "
        "over_35: the length of the game in minutes."
    )
    won: Share = Field(description="count = games won; total = the team's games of the kind.")


class EconomyOut(Windowed):
    """Gold at 15, lane gold, creep score. The same leagues: those of the team's own games."""

    gd15: Gd15 | None = Field(
        description="Team gold lead at 15:00 against the opponent."
        " Null with `player` or `role`: the cut cannot narrow it."
    )
    outer_plates: OuterPlates | None = Field(
        description="Outer-turret plates before 14:00 per game: a record (history). "
        "Null with `player` or `role`: the cut cannot narrow it."
    )
    ladder: list[LadderStep] = Field(
        description="The team's gold lead at 5, 10, 15, 20, 25 and 30 minutes. Empty with "
        "`player` or `role`: the cut cannot narrow it."
    )
    control_wards: ControlWards | None = Field(
        description="Control Wards bought per minute. Null with `player` or `role`: the cut "
        "cannot narrow it."
    )
    won_when: list[WonShare] = Field(
        description="Games won by the lead at 15:00 and by game length, in the order of `when`: "
        "a record, never a forecast. Empty with `player` or `role`."
    )
    roles: list[RoleLane] = Field(description="One per role, top to support.")
    players: list[PlayerLine] = Field(description="One per role with games, top to support.")
