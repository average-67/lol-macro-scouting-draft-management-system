from typing import Literal

from pydantic import Field, ValidationInfo, field_validator

from lol_draft.schemas.base import In, Out
from lol_draft.schemas.enums import StepKind

type BestOf = Literal[1, 3, 5]


class ActionIn(In):
    """One draft step as it happened."""

    kind: StepKind = Field(description="pick or ban; must match the draft order.")
    team: str = Field(
        max_length=64, description="Slug of the acting team; must match the draft order."
    )
    champion: str | None = Field(
        default=None,
        min_length=1,
        max_length=40,
        description="Champion name; null for a missed ban (never for a pick).",
    )


class GameIn(In):
    """One game of the series: sides, who picks first, the steps so far and the winner."""

    blue: str = Field(description="Slug of the team on the blue side.")
    red: str = Field(description="Slug of the team on the red side.")
    first_pick: str = Field(
        description="Slug of the team that picks first; since 2026 side and pick order are two "
        "separate choices."
    )
    actions: list[ActionIn] = Field(
        max_length=20,
        default_factory=list,
        description="Steps in draft order, at most 20 (the tournament order). Every game "
        "but the last needs all 20.",
    )
    winner: str | None = Field(
        default=None,
        description="Slug of the winner; null while the game is unfinished. Every game but the "
        "last needs one.",
    )


class SeriesIn(In):
    """A series so far: the two teams, its length and its games, the last one possibly live."""

    teams: tuple[str, str] = Field(
        description='The two team slugs; the first is "us": on its turn the lists are our '
        "options, on the other team's turn a forecast."
    )
    best_of: BestOf = Field(default=3, description="Series length: 1, 3 or 5.")
    game1_holder: str | None = Field(
        default=None,
        description="Slug of the team with First Selection in game 1, from the rulebook (never "
        "in the data); from game 2 the previous game's loser holds it.",
    )
    games: list[GameIn] = Field(
        max_length=5,
        default_factory=list,
        description="At most five games in order; empty before game 1 starts.",
    )

    @field_validator("game1_holder")
    @classmethod
    def holder_is_a_team(cls, value: str | None, info: ValidationInfo) -> str | None:
        if value is not None and value not in info.data.get("teams", ()):
            raise ValueError
        return value


class BoardIn(SeriesIn):
    """The series so far, for the live draft board."""


class LedgerIn(SeriesIn):
    """The series so far, for the Fearless ledger."""


class StepOut(Out):
    """One step of the 20-step draft order."""

    step: int = Field(description="Step, 1 to 20.")
    kind: StepKind = Field(description="pick or ban.")
    phase: int = Field(description="Draft phase, 1 (steps 1-12) or 2 (steps 13-20).")


class SeriesState(Out):
    """Where the series stands after the given games and steps."""

    locked: list[str] = Field(
        description="Champions picked in completed games: gone for both teams (hard Fearless), "
        "sorted by name."
    )
    banned_now: list[str] = Field(description="Champions banned in the game in progress.")
    picked_now: dict[str, list[str]] = Field(
        description="Team slug -> its picks in the game in progress, in draft order."
    )
    next: StepOut | None = Field(description="The next step; null between games or when over.")
    next_team: str | None = Field(description="Slug of the team acting next; null with no step.")
    holder: str | None = Field(
        description="Slug of the team with First Selection for the current or next game; null "
        "when unknown or the series is over."
    )
    game_number: int = Field(
        description="The current game, or the next one between games; the last game once over."
    )
    wins: dict[str, int] = Field(description="Team slug -> games won so far.")
    over: bool = Field(description="True once a team has won best_of // 2 + 1 games.")
