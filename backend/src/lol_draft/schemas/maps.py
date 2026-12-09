from typing import Self

from pydantic import Field, model_validator

from lol_draft.schemas.base import Out


class MapLayer(Out):
    """Spots on the map image as rows of integer columns; string columns index a name table."""

    grid: int = Field(
        description="Cells per side; cell = row * grid + col on the 0..1 frame of the map image."
    )
    columns: list[str] = Field(
        description='Column names; the first is "cell", the last is "count".'
    )
    rows: list[list[int]] = Field(description="One row per spot group, one integer per column.")
    names: dict[str, list[str]] = Field(
        description="For each index column, the string table its integers point into."
    )

    @model_validator(mode="after")
    def _check_rows(self) -> Self:
        cell = self.columns.index("cell") if "cell" in self.columns else None
        for row in self.rows:
            if len(row) != len(self.columns):
                msg = f"row has {len(row)} values, expected {len(self.columns)}"
                raise ValueError(msg)
            if cell is not None and not 0 <= row[cell] < self.grid * self.grid:
                msg = f"cell {row[cell]} is outside the {self.grid} grid"
                raise ValueError(msg)
        return self


class MapOut(Out):
    """One kind of spot on the map: the team's cells beside the league's."""

    team: MapLayer = Field(
        description='The team\'s spots: columns "cell", "side" (index into names.side), '
        '"count"; cells with 8+ spots only.'
    )
    league: MapLayer = Field(description="The same over every team-game in the comparison set.")
    games: int = Field(description="The team's games: divide counts by it per game.")
    league_games: int = Field(description="Team-games in the comparison set.")
    estimated: bool = Field(
        description="True for wards: placements are inferred from control wards leaving the "
        "inventory, not read from the data."
    )
