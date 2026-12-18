from pydantic import Field

from lol_draft.schemas.common import Suggestion
from lol_draft.schemas.scope import Scoped


class ProtectOut(Scoped):
    """The team's most played picks, with how often opponents ban them."""

    suggestions: list[Suggestion] = Field(
        description="At most 3 rows, most played first (ties by champion): subject = the pick "
        "(3+ picks in the team's last 30 games), action ban (what the opponent does), rate = x "
        "games an opponent banned it, n their games in the window (`series_count` the series), "
        "league = the same champion's ban count over games without the team; why most_played. "
        "Empty under 8 games."
    )
