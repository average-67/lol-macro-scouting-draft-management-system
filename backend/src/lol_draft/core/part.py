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

    def keeps(self, number: int, *, red: bool) -> bool:
        if self.game_number is not None:
            return number == self.game_number
        return self.side is None or red == (self.side == Side.red)

    def of[T: Numbered](self, rows: list[T]) -> list[T]:
        return [r for r in rows if self.keeps(r.number, red=r.red)]


WHOLE = Part()
GAME_NUMBERS = range(1, 6)
