from typing import Literal

from pydantic import BaseModel

from lol_draft.engine.evidence import Rate


class StrengthLine(BaseModel):
    """A pre-game strength line in words from season win records; no probability, no rating."""

    word: Literal["close", "clear_edge"] | None
    reason: Literal["too_few_games", "no_shared_league"] | None = None
    favourite: str | None = None
    records: dict[str, Rate]
    word_held: Rate | None = None
    text: str
