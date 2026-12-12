from pydantic import Field

from lol_draft.core.evidence import Rate
from lol_draft.schemas.base import Out, Scoped
from lol_draft.schemas.enums import Role
from lol_draft.schemas.objectives import MacroLine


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


class PlayerLine(Out):
    """The team's main player in one role, against the league's players in that role."""

    role: Role = Field(description="The role.")
    name: str = Field(description="The player with most games in the role in scope.")
    games: int = Field(description="That player's games in the role in scope.")
    cs_min: float | None = Field(description="Their CS per minute at 15:00; null under 2 games.")
    league: RoleAverage = Field(description="The league's players in the role, comparison set.")
    line: MacroLine = Field(
        description="The same CS per minute shrunk toward the role's league (17 pseudo-games)."
    )
    off: bool = Field(
        description="True when the shrunk value is 0.5+ off the league (the macro test's gate)."
    )


class PerGame(Out):
    """A per-game average beside the league's, with the team's game count."""

    team: float = Field(description="The team's count per game.")
    league: float = Field(description="The league's count per team-game in the comparison set.")
    games: int = Field(description="The team's games behind team.")


class Plates(Out):
    """Turret plates per game by lane."""

    top: PerGame = Field(description="Top lane.")
    mid: PerGame = Field(description="Mid lane.")
    bot: PerGame = Field(description="Bot lane.")


class EconomyOut(Scoped):
    """Gold at 15, the gold curve, lane gold, creep score and turret plates."""

    gd15: MacroLine = Field(description="Team gold lead at 15:00 against the opponent.")
    gold: GoldCurve = Field(description="Gold lead by minute.")
    closes_when_ahead: Rate = Field(
        description="x = games they won; n = games they were 2,000+ gold ahead at 15:00 (the "
        "league fact `closing` is the same count for every team)."
    )
    roles: list[RoleLane] = Field(description="One per role, top to support.")
    players: list[PlayerLine] = Field(description="One per role with games, top to support.")
    plates: Plates = Field(description="Plates they took per game.")
    plates_lost: Plates = Field(description="Plates they lost per game.")
