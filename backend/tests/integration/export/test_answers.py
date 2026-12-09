from typing import TYPE_CHECKING

from lol_draft.export.answers import filters
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from pathlib import Path


def test_filters_drop_patch_event_and_season_with_one_game(tmp_path: Path) -> None:
    db = BuildDb()
    alpha = Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"])
    beta = Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    db.game(alpha, beta, event="One Event", season=2025)
    db.games[-1]["patch"] = "16.1"
    db.game(alpha, beta, event="Common Event", season=2026)
    db.games[-1]["patch"] = "16.2"
    db.game(alpha, beta, event="Common Event", season=2026)
    db.games[-1]["patch"] = "16.2"
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            found = filters(conn, "a")
    finally:
        engine.dispose()

    assert [(entry.value, entry.games) for entry in found.seasons] == [("2026", 2)]
    assert [(entry.value, entry.games) for entry in found.events] == [("Common Event", 2)]
    assert [(entry.value, entry.games) for entry in found.patches] == [("16.2", 2)]
    assert [(entry.value, entry.games) for entry in found.windows] == [
        ("all", 3),
        ("2026", 2),
        ("common-event", 2),
    ]
