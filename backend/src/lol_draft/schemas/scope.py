from typing import Any

from pydantic import ConfigDict, Field

from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import Side


class ScopeOut(Out):
    """What a team answer counted: its window, the team's games in it and the cut itself."""

    window: str = Field(
        description="The window the answer counts, as `window` takes it: the one asked, else the "
        "default (the team's meta window, else its latest season)."
    )
    played: int = Field(
        description="The team's games in the window, all of them: side, game_number and "
        "opponent do not cut it. Print it as the header count."
    )
    side: Side | None = Field(
        default=None, description="The side the answer is cut to; null: both."
    )
    game_number: int | None = Field(
        default=None, description="The game of the series the answer is cut to; null: all."
    )
    opponent: str | None = Field(
        default=None,
        description="The opponent the answer is for (matchup, sheet); null: no opponent.",
    )


# the stored answer has no scope; every 200 adds it, so the contract marks it required
def _scope_required(schema: dict[str, Any]) -> None:
    schema["properties"]["scope"].pop("default", None)
    schema["required"] = [*schema.get("required", []), "scope"]


class Scoped(Out):
    """A team answer that says what it counted."""

    model_config = ConfigDict(json_schema_extra=_scope_required)

    scope: ScopeOut = Field(
        default=ScopeOut(window="", played=0),
        description="What this answer counted; the header and summary print it.",
    )
