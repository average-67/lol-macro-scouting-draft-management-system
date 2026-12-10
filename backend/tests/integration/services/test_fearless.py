from typing import TYPE_CHECKING

from lol_draft.schemas.enums import Unit
from lol_draft.services import fearless

if TYPE_CHECKING:
    from sqlalchemy import Connection


def test_a_champion_picked_earlier_in_the_series_is_not_open(build_db: Connection) -> None:
    rows = {r.champion: r for r in fearless.build(build_db, "c9", "2026").champions}
    vi = rows["Vi"]
    assert [(r.x, r.n) for r in vi.team[:2]] == [(8, 8), (0, 0)]  # locked in every game 2
    assert vi.team[0].unit == Unit.games_when_open
    ornn = rows["Ornn"]
    assert [(r.x, r.n) for r in ornn.team[:2]] == [(0, 8), (8, 8)]
