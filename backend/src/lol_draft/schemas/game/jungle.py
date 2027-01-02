from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.common import Compared
from lol_draft.schemas.enums import Lane


class BySide(Out):
    """One rate per map side."""

    blue: Share = Field(description="On blue side.")
    red: Share = Field(description="On red side.")


class Jungle(Out):
    """Where the team's jungler starts, read against the league: league context first."""

    split: str = Field(description="The team's latest home league split in scope.")
    league: BySide = Field(
        description="That split: count = teamgames whose jungler started on the top half (at 95 "
        "s); total = teamgames with a known start, both over the games the team did not play."
    )
    team: Share = Field(
        description="The team's season in scope: count = top-half starts; total = games with a "
        "known start."
    )


class LaneKills(Out):
    """The jungler's kills in one part of the map."""

    lane: Lane | None = Field(
        description="top, mid or bot. null: outside the lanes, in the river or the jungle."
    )
    kills: Compared = Field(
        description="count = kills there; total = all of them, on the whole map."
    )


class EarlyJungle(Out):
    """What the team does on the map before 14:00."""

    games: int = Field(description="The team's games in scope.")
    invaded: Compared = Field(
        description="count = games in which a player stood in the enemy jungle before its "
        "camps came (1:30, from 2026 on 0:55); total = games."
    )
    lane_swapped: Compared = Field(
        description="count = games with two or more players top and at most one bot from 1:40 to "
        "3:00; total = games with a known setup."
    )
    scuttles: Compared = Field(
        description="count = scuttle crabs they took before 14:00; total = those of both teams."
    )
    jungler_kills: list[LaneKills] = Field(
        description="Kills before 14:00 the jungler made or helped with, top to bot, then "
        "outside the lanes. `maps/jungler_kills` with `phase=laning` has their places. A record, "
        "never a forecast."
    )
