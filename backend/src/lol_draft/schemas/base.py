from pydantic import BaseModel, ConfigDict, Field


class Out(BaseModel):
    model_config = ConfigDict(frozen=True)


class In(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class WindowUsed(Out):
    """The window an answer counted: the key it was read for and the team's games in it."""

    value: str = Field(
        description='The window key the answer counted, e.g. "patches-16.12-16.15": the one sent, '
        "the key it is another name for, or with no `window` sent the default (the `meta` "
        "window of /api/teams/{team}/filters, else the team's latest season when the team or the "
        "opponent lacks it)."
    )
    games: int = Field(
        description="The team's games in that window, all of them: side, game_number and "
        "opponent do not cut it."
    )


class Scoped(Out):
    """An answer over one window of one team."""

    window: WindowUsed | None = Field(
        default=None,
        description="The window this answer counted; always set in API answers (null only "
        "inside the export).",
    )
