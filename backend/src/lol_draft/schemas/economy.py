from pydantic import Field

from lol_draft.core.evidence import Claimed, Rate
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import Role
from lol_draft.schemas.objectives import MacroLine, TestedLine
from lol_draft.schemas.scope import Scoped


class Ahead(Out):
    """How often the team was ahead in gold at two minutes."""

    at_15: Rate = Field(description="x = games ahead at 15:00; n = games that reached it.")
    at_20: Rate = Field(description="x = games ahead at 20:00; n = games that reached it.")


class GoldCurve(Out):
    """The team's mean gold lead minute by minute, overall and in wins and losses."""

    lead: list[float] = Field(
        description="Mean own-minus-enemy gold at minute 1, 2, ... (index 0 = 1:00), up to the "
        "last minute 2+ games reached."
    )
    games: list[int] = Field(description="Games that reached each minute, same index as lead.")
    win_games: list[int] = Field(description="Wins that reached each minute, same index as lead.")
    loss_games: list[int] = Field(
        description="Losses that reached each minute, same index as lead."
    )
    wins: list[float | None] = Field(
        description="Mean in wins; null unless at least 2 wins and 2 losses reached the minute."
    )
    losses: list[float | None] = Field(
        description="Mean in losses; null unless at least 2 wins and 2 losses reached the minute."
    )
    ahead: Ahead = Field(description="Games ahead at 15:00 and 20:00.")


class RoleLane(Out):
    """The team's lane gold at 15:00 in one role against the opposing laner."""

    role: Role = Field(description="The role.")
    gd15: float | None = Field(
        description="Mean gold against the opposing laner; null under 2 games."
    )
    games: int = Field(description="Games with a gold value at 15:00.")


# 21-audit D9: kills, deaths, assists and gold per minute do not repeat; CS at 15 does
class RoleAverage(Out):
    """A role's average creep score per minute at 15:00."""

    cs_min: float | None = Field(
        description="CS per minute at 15:00, 2 decimals; null under 2 games."
    )


class OuterPlates(Claimed):
    """Plates the team took from outer turrets before 14:00, per game, against the league."""

    line: MacroLine = Field(
        description="Plates per game (top1, mid1, bot1 turrets; 2025 feeds name them top, mid, "
        "bot) taken before 14:00, when plates fall; the league's mean and the shrunk team mean."
    )


class PlayerLine(Claimed):
    """The team's main player in one role, against the league's players in that role.

    `evidence` is what the test macro_cs15 found (untested: too few later games) when the shrunk
    line is 0.5+ off the league, else history.
    """

    role: Role = Field(description="The role.")
    name: str = Field(description="The player with most games in the role in scope.")
    games: int = Field(description="That player's games in the role in scope.")
    cs_min: float | None = Field(description="Their CS per minute at 15:00; null under 2 games.")
    league: RoleAverage = Field(description="The league's players in the role, comparison set.")
    line: MacroLine = Field(
        description="The same CS per minute shrunk toward the role's league (17 pseudo-games)."
    )


class EconomyOut(Scoped):
    """Gold at 15, the gold curve, lane gold, creep score."""

    gd15: TestedLine | None = Field(
        description="Team gold lead at 15:00 against the opponent."
        " Null with `player` or `role`: the cut cannot narrow it."
    )
    gold: GoldCurve | None = Field(
        description="Gold lead by minute. Null with `player` or `role`: the cut cannot narrow it."
    )
    closes_when_ahead: Rate | None = Field(
        description="x = games they won; n = games they were 2,000+ gold ahead at 15:00 (the "
        "league fact `closing` is the same count for every team)."
        " Null with `player` or `role`: the cut cannot narrow it."
    )
    outer_plates: OuterPlates | None = Field(
        description="Outer-turret plates before 14:00 per game: a weak tendency or a record, "
        "see evidence. Null with `player` or `role`: the cut cannot narrow it."
    )
    roles: list[RoleLane] = Field(description="One per role, top to support.")
    players: list[PlayerLine] = Field(description="One per role with games, top to support.")
