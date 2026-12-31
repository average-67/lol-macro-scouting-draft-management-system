from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.window import Windowed


class Line(Out):
    """One champion a team bans against the other, with what the player it hits picks instead."""

    champion: str = Field(description="Champion name.")
    rate: Share = Field(
        description="count = meetings in the window where the banning team banned it; total = "
        "meetings."
    )
    elsewhere: Share | None = Field(
        description="The banning team's same count over its games against every other opponent; "
        "null when it has none."
    )
    in_pool_of: str | None = Field(
        description="The current player whose pool holds the champion (the pool "
        "`instead_in_list` in /api/accuracy tests); null when it is in no pool."
    )
    instead: list[str] = Field(
        description="The 3 open champions `in_pool_of` is likeliest to pick in his role with "
        "the champion gone (the ledger's `instead`), likeliest first; empty when `in_pool_of` is "
        "null."
    )


class LinesOut(Windowed):
    """The bans two teams aim at each other, side by side: a record, never a forecast."""

    protect: list[Line] = Field(
        description="`opponent`'s most frequent bans against `team` (as `opponent_bans` of "
        "/matchup): the champions to protect; `in_pool_of` is a player of `team`. Empty under 2 "
        "meetings. A record of these meetings; the accuracy row `protect` says how often opponents "
        "ban the champions a team plays most."
    )
    target: list[Line] = Field(
        description="`team`'s most frequent bans against `opponent` (as `team_bans` of /matchup): "
        "the champions to target; `in_pool_of` is a player of `opponent`. Empty under 2 meetings. "
        "A record: `team_bans` is history_only in /api/accuracy."
    )
