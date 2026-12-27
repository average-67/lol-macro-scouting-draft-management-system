from typing import Literal, Self

from pydantic import Field, model_validator

from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import MapPhase
from lol_draft.schemas.window import Windowed


class Frame(Out):
    """Where cell numbers sit: counted on the Data Dragon map image."""

    image: Literal["ddragon:map11"] = Field(
        default="ddragon:map11", description="The map image the cells are counted on."
    )
    grid: int = Field(description="Cells per side of the image.")
    origin: Literal["top-left"] = Field(
        default="top-left", description="Row 0 is the top of the image, column 0 the left."
    )


class MapLayer(Out):
    """Spots on the map image as rows of integer columns; string columns index a name table."""

    grid: int = Field(
        description="Cells per side; cell = row * grid + col, row from the top, column from the "
        "left of the map image."
    )
    frame: Frame = Field(description="How to place cells on the map image.")
    columns: list[str] = Field(
        description='Column names; the first is "cell", the last is "count".'
    )
    rows: list[list[int]] = Field(description="One row per spot group, one integer per column.")
    names: dict[str, list[str]] = Field(
        description="For each index column, the string table its integers point into."
    )
    u: list[float] = Field(
        default_factory=list,
        description="Per row: cell centre across the image, 0 at the left edge, 1 at the right.",
    )
    v: list[float] = Field(
        default_factory=list,
        description="Per row: cell centre down the map image, 0 at the top edge, 1 at the bottom.",
    )

    @model_validator(mode="after")
    def _check_rows(self) -> Self:
        cell = self.columns.index("cell") if "cell" in self.columns else None
        if self.u and (len(self.u) != len(self.rows) or len(self.v) != len(self.rows)):
            msg = "u and v need one value per row"
            raise ValueError(msg)
        for row in self.rows:
            if len(row) != len(self.columns):
                msg = f"row has {len(row)} values, expected {len(self.columns)}"
                raise ValueError(msg)
            if cell is not None and not 0 <= row[cell] < self.grid * self.grid:
                msg = f"cell {row[cell]} is outside the {self.grid} grid"
                raise ValueError(msg)
        return self


class PhaseEntry(Out):
    """One part of the game the map can show alone, with what the team has in it."""

    phase: MapPhase = Field(description="The `phase` value to send.")
    from_s: int = Field(description="Start, in game seconds, included.")
    to_s: int | None = Field(
        default=None, description="End, in game seconds, excluded; null for late (to the end)."
    )
    spots: int = Field(description="The team's spots in the phase, summed over `minutes`.")
    cells_kept: int = Field(
        description="Rows of the team's layer for this phase (every cell with a spot): 0 greys the "
        "phase."
    )


class MinuteCount(Out):
    """The team's spots in one minute of the game, for a histogram."""

    minute: int = Field(description="Minute of the game: 0 is 0:00-0:59.")
    spots: int = Field(description="The team's spots in that minute over the window's games.")


class SideGames(Out):
    """Games on each side of the map."""

    blue: int = Field(description="On blue side.")
    red: int = Field(description="On red side.")


class MapOut(Windowed):
    """One kind of spot on the map: the team's cells beside the league's."""

    team: MapLayer = Field(
        description='The team\'s spots: columns "cell", "side" (index into names.side), '
        '"count"; every cell with a spot.'
    )
    league: MapLayer = Field(
        description="The same over every team-game of the leagues the team played in."
    )
    team_games: int = Field(
        description="The team's games with in-game detail in the window (GRID only, not the "
        "`games` header count), without the games in `no_data_games`: divide counts by it per "
        "game."
    )
    team_side_games: SideGames = Field(
        description="`team_games` by the side the team was on: divide the counts of one side by it."
    )
    league_games: int = Field(description="Team-games of the leagues the team played in.")
    league_side_games: SideGames = Field(description="`league_games` by side.")
    no_data: bool = Field(
        default=False,
        description="True for a ward map when every one of the team's games in the window is in "
        "2026-01 to 2026-06, when placements were undercounted: show no map. False for every "
        "other layer and window.",
    )
    no_data_games: int = Field(
        default=0,
        description="The team's games of the window left out of a ward map because they are in "
        "2026-01 to 2026-06; `team_games` counts the others. 0 for kills and deaths.",
    )
    phases: list[PhaseEntry] = Field(
        default=[],
        description="Laning, mid and late in game order with the team's spots and kept "
        "cells: the same in every phase's answer.",
    )
    minutes: list[MinuteCount] = Field(
        default=[],
        description="The team's spots per minute of the game, minutes in order. The same in every "
        "phase's answer.",
    )
