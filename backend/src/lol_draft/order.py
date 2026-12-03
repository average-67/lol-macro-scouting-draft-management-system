from dataclasses import dataclass
from typing import Literal

type Kind = Literal["pick", "ban"]
type Slot = Literal["A", "B"]


@dataclass(frozen=True, slots=True)
class Step:
    """One step of the tournament draft; A is the team that picks first."""

    seq: int
    kind: Kind
    slot: Slot
    phase: int


_PLAN = "bA1 bB1 bA1 bB1 bA1 bB1 pA1 pB1 pB1 pA1 pA1 pB1 bB2 bA2 bB2 bA2 pB2 pA2 pA2 pB2"
_KINDS: dict[str, Kind] = {"b": "ban", "p": "pick"}
_SLOTS: dict[str, Slot] = {"A": "A", "B": "B"}


def _steps() -> tuple[Step, ...]:
    return tuple(
        Step(i, _KINDS[code[0]], _SLOTS[code[1]], int(code[2]))
        for i, code in enumerate(_PLAN.split(), 1)
    )


ORDER: tuple[Step, ...] = _steps()
ROLES: tuple[str, ...] = ("top", "jungle", "mid", "bot", "support")
