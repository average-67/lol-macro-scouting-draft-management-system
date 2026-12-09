from typing import TYPE_CHECKING

from lol_draft.export import answers
from lol_draft.export.answers import filters
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from pathlib import Path

    import pytest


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


def test_filters_use_the_privacy_floor_for_every_value(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(answers, "MIN_GAMES", 3, raising=False)
    db = BuildDb()
    alpha = Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"])
    beta = Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    for _ in range(2):
        db.game(alpha, beta, event="Below Floor", season=2025)
        db.games[-1]["patch"] = "16.1"
    for _ in range(3):
        db.game(alpha, beta, event="At Floor", season=2026)
        db.games[-1]["patch"] = "16.2"
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            found = filters(conn, "a")
    finally:
        engine.dispose()

    assert [(entry.value, entry.games) for entry in found.seasons] == [("2026", 3)]
    assert [(entry.value, entry.games) for entry in found.events] == [("At Floor", 3)]
    assert [(entry.value, entry.games) for entry in found.patches] == [("16.2", 3)]
