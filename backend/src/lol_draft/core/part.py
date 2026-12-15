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
        return slice_of(self)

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


# The slice grammar, both ways: "" (whole), "game:<n>", "side:<side>", "phase:<phase>",
# "series:<key>". Only AnswerKey.of and Part build a slice; a slice that does not parse is a
# programmer error.
def slice_of(part: Part = WHOLE, phase: str | None = None, series: str | None = None) -> str:
    if series:
        return f"series:{series}"
    if phase:
        return f"phase:{phase}"
    if part.game_number is not None:
        return f"game:{part.game_number}"
    return f"side:{part.side}" if part.side else ""


# a slice as (kind, value): ("", "") for the whole window; the kinds are not checked
def parse_slice(slice_: str) -> tuple[str, str]:
    kind, _, value = slice_.partition(":")
    return kind, value


# the cut a slice names, as the params of a 404, in their order: side, game_number, phase
def slice_params(slice_: str) -> dict[str, str | int]:
    if not slice_:
        return {}
    kind, _, value = slice_.partition(":")
    if not value or kind not in ("side", "game", "phase", "series"):
        msg = f"not a slice: {slice_!r}"
        raise ValueError(msg)
    if kind == "game":
        try:
            return {"game_number": int(value)}
        except ValueError:
            msg = f"not a slice: {slice_!r}"
            raise ValueError(msg) from None
    return {kind: value}
