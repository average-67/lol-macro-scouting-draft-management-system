from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import Role
from lol_draft.schemas.window import Windowed


class Gd15(Out):
    """The team's gold lead at 15:00 against the opponent."""

    gold_at_15: float = Field(
        description="Mean own-minus-enemy team gold at 15:00 over the games with a value; the "
        "other teams' mean is 0 (a lead is zero-sum)."
    )
    ahead_in: Share = Field(
        description="count = games ahead in gold at 15:00; total = games with a value."
    )
    games: Share = Field(
        description="count = games with a value; total = the team's games in scope."
    )


class RoleLane(Out):
    """The team's lane gold at 15:00 in one role against the opposing laner."""

    role: Role = Field(description="The role.")
    gold_diff_15: float | None = Field(
        description="Mean gold against the opposing laner; null under 2 games."
    )
    games: int = Field(description="Games with a gold value at 15:00.")


class OuterPlates(Out):
    """Plates the team took from outer turrets before 14:00, per game, against the league."""

    plates_per_game: float = Field(
        description="Plates per game (top1, mid1, bot1 turrets; 2025 feeds name them top, mid, "
        "bot) taken before 14:00, when plates fall."
    )
    league_plates_per_game: float = Field(description="The same over the comparison set.")
    games: Share = Field(
        description="count = games with a value; total = the team's games in scope."
    )


class PlayerLine(Out):
    """The team's main player in one role, against the league's players in that role."""

    role: Role = Field(description="The role.")
    name: str = Field(description="The player with most games in the role in scope.")
    games: int = Field(description="That player's games in the role in scope.")
    cs_per_min_15: float | None = Field(
        description="Their CS per minute at 15:00; null under 2 games."
    )
    league_cs_per_min_15: float | None = Field(
        description="The league's players in the role, comparison set; null under 2 games."
    )


class EconomyOut(Windowed):
    """Gold at 15, lane gold, creep score."""

    gd15: Gd15 | None = Field(
        description="Team gold lead at 15:00 against the opponent."
        " Null with `player` or `role`: the cut cannot narrow it."
    )
    outer_plates: OuterPlates | None = Field(
        description="Outer-turret plates before 14:00 per game: a record (history). "
        "Null with `player` or `role`: the cut cannot narrow it."
    )
    roles: list[RoleLane] = Field(description="One per role, top to support.")
    players: list[PlayerLine] = Field(description="One per role with games, top to support.")
