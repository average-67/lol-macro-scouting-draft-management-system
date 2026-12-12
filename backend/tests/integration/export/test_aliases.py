from typing import TYPE_CHECKING

from lol_draft.export.answers import filters
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from pathlib import Path

    from lol_draft.schemas.catalog import Filters

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def _filters(tmp_path: Path, patches: list[tuple[str, str, int]]) -> Filters:
    db = BuildDb()
    for patch, event, n in patches:
        for _ in range(n):
            db.game(Side("a", A5), Side("b", B5), event=event, season=2026)
            db.games[-1]["patch"] = patch
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            return filters(conn, "a")
    finally:
        engine.dispose()


def test_a_window_lists_the_other_keys_that_name_the_same_games(tmp_path: Path) -> None:
    found = _filters(tmp_path, [("16.1", "Cup", 12), ("16.2", "Cup", 12), ("16.3", "Cup", 12)])
    also = {w.value: w.also for w in found.windows}

    assert also["2026~patches-16.1-16.2"] == ["cup~patches-16.1-16.2", "patches-16.1-16.2"]


def test_a_base_window_lists_the_range_keys_with_its_games(tmp_path: Path) -> None:
    found = _filters(tmp_path, [("16.1", "Cup", 12), ("16.2", "Cup", 12)])
    also = {w.value: w.also for w in found.windows}

    # both patches are every game: the season, the event and "all" are one set
    assert "2026~patches-16.1-16.2" in also["all"]
    assert "patches-16.1-16.2" in also["all"]


def test_a_window_with_no_other_name_has_an_empty_also(tmp_path: Path) -> None:
    found = _filters(tmp_path, [("16.1", "Cup", 12), ("16.2", "Cup", 12)])

    assert {w.value: w.also for w in found.windows if w.value == "2026"} == {"2026": []}
