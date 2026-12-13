from dataclasses import dataclass
from typing import Protocol

from lol_draft.schemas.enums import Side


class Numbered(Protocol):
    number: int
    red: bool


@dataclass(frozen=True, slots=True)
class Part:
    game_number: int | None = None
    side: Side | None = None

    # the answers key (app.duckdb `answers.slice`)
    @property
    def key(self) -> str:
        if self.game_number is not None:
            return f"game:{self.game_number}"
        return f"side:{self.side}" if self.side else ""

    def keeps(self, number: int, *, red: bool) -> bool:
        if self.game_number is not None:
            return number == self.game_number
        return self.side is None or red == (self.side == Side.red)

    def of[T: Numbered](self, rows: list[T]) -> list[T]:
        return [r for r in rows if self.keeps(r.number, red=r.red)]


WHOLE = Part()
GAME_NUMBERS = range(1, 6)  # best of five
SIDE_PARTS = tuple(Part(side=s) for s in Side)
PARTS = (*(Part(game_number=k) for k in GAME_NUMBERS), *SIDE_PARTS)
