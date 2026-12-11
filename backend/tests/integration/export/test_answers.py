from typing import TYPE_CHECKING

from lol_draft.core.windows import MAX_SPAN
from lol_draft.export import answers
from lol_draft.export.answers import filters, windows_of
from lol_draft.schemas.enums import RangeReason
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from pathlib import Path

    import pytest

    from lol_draft.schemas.catalog import FilterEntry, Filters, RangeEntry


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


def _patched(db: BuildDb, patches: list[tuple[str, str, int]]) -> None:
    alpha = Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"])
    beta = Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    for patch, event, n in patches:
        for _ in range(n):
            db.game(alpha, beta, event=event, season=2026)
            db.games[-1]["patch"] = patch


def _filters_of(tmp_path: Path, patches: list[tuple[str, str, int]]) -> Filters:
    db = BuildDb()
    _patched(db, patches)
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            return filters(conn, "a")
    finally:
        engine.dispose()


def test_meta_window_takes_the_latest_patches_until_ten_games(tmp_path: Path) -> None:
    found = _filters_of(tmp_path, [("16.1", "Cup", 3), ("16.2", "Cup", 8), ("16.10", "Final", 4)])

    assert found.meta == found.windows[0]
    assert (found.windows[0].value, found.windows[0].games) == ("patches-16.2-16.10", 12)


def test_meta_window_never_leaves_one_game_of_a_window_it_sits_in(tmp_path: Path) -> None:
    found = _filters_of(tmp_path, [("16.1", "Cup", 1), ("16.2", "Cup", 10)])

    assert (found.windows[0].value, found.windows[0].games) == ("patches-16.1-16.2", 11)


def test_no_meta_window_under_ten_games(tmp_path: Path) -> None:
    found = _filters_of(tmp_path, [("16.1", "Cup", 4), ("16.2", "Cup", 5)])

    assert found.meta is None
    assert [w.value for w in found.windows] == ["all", "2026", "cup"]


A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


# (patch, opponent, a on red, games)
def _meta_of(tmp_path: Path, games: list[tuple[str, str, bool, int]]) -> FilterEntry | None:
    db = BuildDb()
    for patch, other, red, n in games:
        for _ in range(n):
            a, o = Side("a", A5), Side(other, B5)
            db.game(*((o, a) if red else (a, o)), event="Cup", season=2026)
            db.games[-1]["patch"] = patch
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            return filters(conn, "a").meta
    finally:
        engine.dispose()


# Junie review: the meta whole answer against the season's blue-side answer
def test_meta_window_never_leaves_one_game_of_a_side_slice(tmp_path: Path) -> None:
    found = _meta_of(
        tmp_path, [("16.1", "b", False, 1), ("16.1", "b", True, 3), ("16.2", "b", False, 10)]
    )

    assert found is not None
    assert (found.value, found.games) == ("patches-16.1-16.2", 14)


# Junie review: head-to-head games against one opponent
def test_meta_window_never_leaves_one_game_against_an_opponent(tmp_path: Path) -> None:
    found = _meta_of(
        tmp_path,
        [
            ("16.1", "c", False, 1),
            ("16.1", "b", False, 4),
            ("16.2", "b", False, 8),
            ("16.2", "c", False, 2),
        ],
    )

    assert found is not None
    assert (found.value, found.games) == ("patches-16.1-16.2", 15)


def _ranges(
    tmp_path: Path, patches: list[tuple[str, str, int]]
) -> dict[tuple[str, str], RangeEntry]:
    found = _filters_of(tmp_path, patches)
    return {(e.first, e.last): e for e in found.ranges if e.scope == "2026"}


def test_ranges_list_every_span_of_played_patches_with_counts(tmp_path: Path) -> None:
    got = _ranges(tmp_path, [("16.1", "Cup", 12), ("16.2", "Cup", 12), ("16.3", "Cup", 12)])

    two = got["16.1", "16.2"]
    assert (two.games, two.available, two.reason) == (24, True, None)
    assert (two.first, two.last, two.scope) == ("16.1", "16.2", "2026")
    # all three patches are every game: the same answer as "all"
    assert two.value == "2026~patches-16.1-16.2"
    assert got["16.1", "16.3"].value == "all"


def test_a_range_under_ten_games_is_listed_unavailable_with_its_count(tmp_path: Path) -> None:
    got = _ranges(tmp_path, [("16.1", "Cup", 5), ("16.2", "Cup", 12), ("16.3", "Cup", 12)])

    few = got["16.1", "16.1"]
    assert (few.available, few.reason, few.games) == (False, RangeReason.too_few_games, 5)


def test_a_range_one_game_longer_than_a_published_one_is_held_back(tmp_path: Path) -> None:
    # 16.3 has one game: 16.2-16.3 = 11 minus 16.2 = 10 would give that game back
    got = _ranges(
        tmp_path,
        [("16.1", "Cup", 10), ("16.2", "Cup", 10), ("16.3", "Cup", 1), ("16.4", "Cup", 10)],
    )

    assert got["16.2", "16.2"].available
    held = got["16.2", "16.3"]
    assert (held.available, held.reason, held.games) == (
        False,
        RangeReason.one_game_remainder,
        None,
    )
    assert got["16.1", "16.2"].available
    assert got["16.1", "16.3"].reason == RangeReason.one_game_remainder


def test_served_windows_never_differ_by_one_game(tmp_path: Path) -> None:
    db = BuildDb()
    _patched(
        db, [("16.1", "Cup", 10), ("16.2", "Cup", 10), ("16.3", "Cup", 1), ("16.4", "Cup", 10)]
    )
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            _, served = windows_of(conn, "a")
    finally:
        engine.dispose()

    sets = list(served.values())
    assert any(w.startswith("patches-") for w in served)
    assert not [(a, b) for a in sets for b in sets if a < b and len(b - a) == 1]


def test_a_range_longer_than_the_cap_is_unavailable(tmp_path: Path) -> None:
    patches = [(f"16.{i}", "Cup", 12) for i in range(1, MAX_SPAN + 3)]
    got = _ranges(tmp_path, patches)

    assert got["16.1", f"16.{MAX_SPAN}"].available
    long = got["16.1", f"16.{MAX_SPAN + 1}"]
    assert (long.available, long.reason) == (False, RangeReason.too_long)
