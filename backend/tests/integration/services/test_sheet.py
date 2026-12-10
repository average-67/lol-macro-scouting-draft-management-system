from typing import TYPE_CHECKING

from lol_draft.schemas.enums import Role
from lol_draft.services import draft_habits, fearless, matchup, players, sheet

if TYPE_CHECKING:
    from sqlalchemy import Connection


# the sheet only rearranges the four stored answers: every field is one of their parts
def test_sheet_uses_only_answers(build_db: Connection) -> None:
    p = players.build(build_db, "c9", "all")
    h = draft_habits.build(build_db, "c9", "all")
    f = fearless.build(build_db, "c9", "all")
    m = matchup.build(build_db, "all", {"c9": "c9", "tl": "tl"}, {})
    out = sheet.compose(p, h, f, m)
    assert out.players == p.players
    assert (out.first_bans, out.first_picks) == (h.first_bans, h.first_picks)
    assert out.bans_on_us == m.preview.our_bans
    assert [s.game_number for s in out.fearless_tracker] == [1, 2, 3, 4, 5]
    for s in out.fearless_tracker:
        assert [(c.champion, c.rate) for c in s.champions] == [
            (b.champion, b.team[s.game_number - 1]) for b in f.champions
        ]
    stats = {c.champion: c for c in h.champions}
    for role, listed in out.priority_by_role.items():
        assert all(next(iter(stats[c.champion].roles)) == role for c in listed)
        assert all(c.rate == stats[c.champion].picked for c in listed)
    assert [c.champion for c in out.priority_by_role[Role.top]] == ["Aatrox", "Ornn"]
