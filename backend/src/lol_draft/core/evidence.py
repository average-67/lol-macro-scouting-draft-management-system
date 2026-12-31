from enum import StrEnum

from pydantic import Field

from lol_draft.schemas.base import Out

THIN = 8

HISTORY_NOTE = "History, never a forecast."


class Evidence(StrEnum):
    repeats = "repeats"
    history = "history"
    estimated = "estimated"
    untested = "untested"


class Share(Out):
    """How often: `count` of `total` (12 of 20 games); the client divides and greys a small one."""

    count: int = Field(description="Events counted: the numerator, 0 <= count <= total.")
    total: int = Field(description="Chances: the denominator and sample size; 0 when none.")
