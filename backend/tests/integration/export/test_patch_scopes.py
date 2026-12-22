from typing import TYPE_CHECKING

from lol_draft.export.answer_rows import filters
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from pathlib import Path

    from lol_draft.schemas.catalog import Filters


def _filters_of(tmp_path: Path, db: BuildDb) -> Filters:
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            return filters(conn, "a")
    finally:
        engine.dispose()


def test_patch_lists_its_qualifying_season_and_event_slugs(tmp_path: Path) -> None:
    db = BuildDb()
    alpha = Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"])
    beta = Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    for event in ("Spring Open", "Summer Cup"):
        for _ in range(2):
            db.game(alpha, beta, event=event, season=2026)
            db.games[-1]["patch"] = "16.1"

    found = _filters_of(tmp_path, db)
    patch = found.patches[0]

    assert patch.seasons == ["2026"]
    assert patch.events == ["spring-open", "summer-cup"]


def test_patch_lists_only_its_season_and_single_event(tmp_path: Path) -> None:
    db = BuildDb()
    alpha = Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"])
    beta = Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    for _ in range(2):
        db.game(alpha, beta, event="Winter Cup", season=2025)
        db.games[-1]["patch"] = "16.2"

    found = _filters_of(tmp_path, db)
    patch = found.patches[0]

    assert patch.seasons == ["2025"]
    assert patch.events == ["winter-cup"]


def test_patch_lists_an_event_with_one_game(tmp_path: Path) -> None:
    db = BuildDb()
    alpha = Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"])
    beta = Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    for _ in range(2):
        db.game(alpha, beta, event="Spring Open", season=2026)
        db.games[-1]["patch"] = "16.1"
    db.game(alpha, beta, event="One-off Event", season=2026)
    db.games[-1]["patch"] = "16.1"

    found = _filters_of(tmp_path, db)
    patch = found.patches[0]

    assert sorted(entry.value for entry in found.events) == ["One-off Event", "Spring Open"]
    assert patch.seasons == ["2026"]
    assert patch.events == ["one-off-event", "spring-open"]


def test_leagues_and_markers_of_a_team(tmp_path: Path) -> None:
    db = BuildDb()
    beta = Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    for patch, league in (("16.1", "LCS"), ("16.1", "LCS"), ("16.2", "LEC")):
        db.game(Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]), beta, league=league)
        db.games[-1]["patch"] = patch
    for row in db.players:
        if row["game"] == "g2" and row["team"] == "a" and row["role"] == "jungle":
            row["name"] = "newcomer"
        if row["game"] == "g1" and row["team"] == "a" and row["role"] == "jungle":
            row["name"] = "undated"
            row["started_at"] = None

    found = _filters_of(tmp_path, db)

    assert [(v.value, v.games) for v in found.leagues] == [("LCS", 2), ("LEC", 1)]
    assert [(m.kind, m.date_key, m.value) for m in found.markers] == [
        ("patch", "2026-01-10", "16.2"),
        ("roster", "2026-01-10", "newcomer"),
    ]
