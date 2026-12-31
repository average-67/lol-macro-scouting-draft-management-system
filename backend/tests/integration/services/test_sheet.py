from typing import TYPE_CHECKING

from lol_draft.schemas.flags import FlagsOut
from lol_draft.services import draft_habits, matchup, players, sheet

if TYPE_CHECKING:
    from lol_draft.dao.store import Store


def test_sheet_uses_only_answers(league_store: Store) -> None:
    p = players.build(league_store, "c9", "all")
    h = draft_habits.build(league_store, "c9", "all")
    m = matchup.build(league_store, "all", "c9", "tl", {})
    out = sheet.compose(p, h, m, FlagsOut(flags=[]))
    assert out.players == p.players
    assert (out.first_bans, out.first_picks) == (h.first_bans, h.first_picks)
    assert (out.team_bans, out.opponent_bans) == (m.team_bans, m.opponent_bans)
    assert out.flags == []
