from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out


class WinEstimate(Out):
    """The team's chance of winning a game before the draft, from both teams' ratings and the side.

    The draft adds nothing to it; /api/accuracy has the `win_estimate` row.
    """

    blue: int = Field(description="`team`'s chance of winning a game on blue, percent.")
    red: int = Field(description="`team`'s chance of winning a game on red, percent.")
    records: dict[str, Share] = Field(
        description="Team slug -> the games its rating was built from, all seasons up to the "
        "latest one of `team`: count = games won; total = games played."
    )
