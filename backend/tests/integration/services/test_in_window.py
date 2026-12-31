from typing import TYPE_CHECKING

from lol_draft.services.matches import rows
from support.world import Side, World

if TYPE_CHECKING:
    from support.world import Open

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def _db() -> World:
    db = World()
    for patch, event, season in [
        ("15.24", "Cup A", 2025),
        ("16.1", "Cup B", 2026),
        ("16.2", "Cup B", 2026),
        ("16.2", "Cup C", 2026),
        ("16.3", "Cup C", 2026),
    ]:
        db.game(Side("a", A5), Side("b", B5), event=event, season=season)
        db.games[-1]["patch"] = patch
    return db


def _count(store: Open, window: str) -> int:
    conn = store(_db())
    return len({r.game for r in rows.team_games(conn, window)})


def test_a_range_alone_reads_every_season(store: Open) -> None:
    assert _count(store, "patches-15.24-16.1") == 2


def test_a_season_range_stays_in_the_season(store: Open) -> None:
    assert _count(store, "2026~patches-15.24-16.2") == 3


def test_an_event_range_stays_in_the_event(store: Open) -> None:
    assert _count(store, "cup-c~patches-16.2-16.3") == 2
    assert _count(store, "cup-b~patches-16.2-16.3") == 1
