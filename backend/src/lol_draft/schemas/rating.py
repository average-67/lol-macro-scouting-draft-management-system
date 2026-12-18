from pydantic import Field

from lol_draft.core.evidence import Claimed, Evidence, Rate


class WinEstimate(Claimed):
    """The team's chance of winning a game before the draft, from both teams' ratings and the side.

    `test` is win_estimate: in /api/reference its `rates` give, per band, how often a team in that
    band won (`band_<low>_<high>`) and how often the favourite won. The draft adds nothing to it.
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
    draft_adds: Evidence = Field(
        description="Whether champion picks add to rating and side (test win_draft): history = "
        "no gain shown, so the chance is the same before and after the draft; repeats = they "
        "add. The draft terms are not in as_blue and as_red."
    )
    records: dict[str, Rate] = Field(
        description="Team slug -> the games its rating was built from, all seasons up to the "
        "latest one of `team`: x = games won; n = games played."
    )
