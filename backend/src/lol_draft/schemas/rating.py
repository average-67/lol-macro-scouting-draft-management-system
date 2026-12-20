from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out


class WinEstimate(Out):
    """The team's chance of winning a game before the draft, from both teams' ratings and the side.

    The draft adds nothing to it; /api/accuracy has the `win_estimate` row.
    """

    as_blue: float = Field(description="`team`'s chance of winning a game on blue, 0..1.")
    as_red: float = Field(description="`team`'s chance of winning a game on red, 0..1.")
    band_as_blue: str = Field(
        description="The band of as_blue: the key of the test's `rates` is `band_` plus this."
    )
    band_as_red: str = Field(description="The band of as_red, the same.")
    ready: bool = Field(
        description="Always true when the estimate is present: it is served only when both teams "
        "have 10+ rated games (under that it is null). Kept for the shape shared with the "
        "VALORANT app, which serves under 10 games with this false."
    )
    records: dict[str, Share] = Field(
        description="Team slug -> the games its rating was built from, all seasons up to the "
        "latest one of `team`: count = games won; total = games played."
    )
