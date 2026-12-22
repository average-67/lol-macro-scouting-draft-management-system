from typing import TYPE_CHECKING

from lol_draft.schemas.flags import FlagsOut
from lol_draft.services import draft_habits, matchup, players, sheet

if TYPE_CHECKING:
    from sqlalchemy import Connection


# the sheet only rearranges the four stored answers: every field is one of their parts
def test_sheet_uses_only_answers(build_db: Connection) -> None:
    p = players.build(build_db, "c9", "all")
    h = draft_habits.build(build_db, "c9", "all")
    m = matchup.build(build_db, "all", {"c9": "c9", "tl": "tl"}, {})
    out = sheet.compose(p, h, m, FlagsOut(flags=[]))
    assert out.players == p.players
    assert (out.first_bans, out.first_picks) == (h.first_bans, h.first_picks)
    assert (out.team_bans, out.opponent_bans) == (m.team_bans, m.opponent_bans)
    assert out.flags == []
