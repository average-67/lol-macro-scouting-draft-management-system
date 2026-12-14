from typing import TYPE_CHECKING

from sqlalchemy import select

from lol_draft.core.windows import MAX_SPAN
from lol_draft.dao.build_reads import in_window
from lol_draft.dao.build_schema import games
from lol_draft.export import answers
from lol_draft.export.answers import filters, windows_of
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from pathlib import Path

    import pytest

    from lol_draft.schemas.catalog import Filters, WindowEntry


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

    assert [(entry.value, entry.played) for entry in found.seasons] == [("2026", 2)]
    assert [(entry.value, entry.played) for entry in found.events] == [("Common Event", 2)]
    assert [(entry.patch, entry.played) for entry in found.patches] == [("16.2", 2)]
    assert [(entry.value, entry.played) for entry in found.windows] == [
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

    assert [(entry.value, entry.played) for entry in found.seasons] == [("2026", 3)]
    assert [(entry.value, entry.played) for entry in found.events] == [("At Floor", 3)]
    assert [(entry.patch, entry.played) for entry in found.patches] == [("16.2", 3)]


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
    assert (found.windows[0].value, found.windows[0].played) == ("patches-16.2-16.10", 12)


def test_meta_window_never_leaves_one_game_of_a_window_it_sits_in(tmp_path: Path) -> None:
    found = _filters_of(tmp_path, [("16.1", "Cup", 1), ("16.2", "Cup", 10)])

    assert (found.windows[0].value, found.windows[0].played) == ("patches-16.1-16.2", 11)


def test_no_meta_window_under_ten_games(tmp_path: Path) -> None:
    found = _filters_of(tmp_path, [("16.1", "Cup", 4), ("16.2", "Cup", 5)])

    assert found.meta is None
    assert [w.value for w in found.windows] == ["all", "2026", "cup", "last-5"]


A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


# (patch, opponent, a on red, games)
def _meta_of(tmp_path: Path, games: list[tuple[str, str, bool, int]]) -> WindowEntry | None:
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
    assert (found.value, found.played) == ("patches-16.1-16.2", 14)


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
    assert (found.value, found.played) == ("patches-16.1-16.2", 15)


def _where(tmp_path: Path, patches: list[tuple[str, str, int]]) -> tuple[set[str], dict[str, int]]:
    found = _filters_of(tmp_path, patches)
    return {w.value for w in found.windows}, {u.value: u.played for u in found.unavailable}


def test_served_ranges_are_windows_with_their_kind_and_games(tmp_path: Path) -> None:
    found = _filters_of(tmp_path, [("16.1", "Cup", 12), ("16.2", "Cup", 12), ("16.3", "Cup", 12)])

    kinds = {w.value: (w.kind, w.played) for w in found.windows}
    assert kinds["2026~patches-16.1-16.2"] == ("season_range", 24)
    assert kinds["2026~patches-16.2-16.3"] == ("season_range", 24)
    # all three patches are every game: the same window as "all", not a second key
    assert "2026~patches-16.1-16.3" not in kinds
    assert kinds["all"] == ("all", 36)


def test_a_range_under_ten_games_is_unavailable_with_its_count(tmp_path: Path) -> None:
    windows, unavailable = _where(
        tmp_path, [("16.1", "Cup", 5), ("16.2", "Cup", 12), ("16.3", "Cup", 12)]
    )

    assert unavailable["2026~patches-16.1-16.1"] == 5
    assert "2026~patches-16.1-16.1" not in windows


def test_a_range_one_game_longer_than_a_published_one_is_held_back(tmp_path: Path) -> None:
    # 16.3 has one game: 16.2-16.3 = 11 minus 16.2 = 10 would give that game back
    windows, unavailable = _where(
        tmp_path,
        [("16.1", "Cup", 10), ("16.2", "Cup", 10), ("16.3", "Cup", 1), ("16.4", "Cup", 10)],
    )

    assert "2026~patches-16.2-16.2" in windows
    assert "2026~patches-16.1-16.2" in windows
    for held in ("2026~patches-16.2-16.3", "2026~patches-16.1-16.3"):
        # neither served nor listed: its count beside the others would give the game back
        assert held not in windows
        assert held not in unavailable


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
    assert any(w.startswith("2026~patches-") for w in served)
    assert not [(a, b) for a in sets for b in sets if a < b and len(b - a) == 1]


def test_a_range_longer_than_the_cap_is_unavailable(tmp_path: Path) -> None:
    patches = [(f"16.{i}", "Cup", 12) for i in range(1, MAX_SPAN + 3)]
    windows, unavailable = _where(tmp_path, patches)

    assert f"2026~patches-16.1-16.{MAX_SPAN}" in windows
    assert f"2026~patches-16.1-16.{MAX_SPAN + 1}" in unavailable


# Junie review: a listed count one game off a published side cut gives that game back
def test_an_unavailable_count_one_off_a_published_side_cut_is_not_listed(tmp_path: Path) -> None:
    db = BuildDb()
    for patch, red, n in [("16.1", False, 1), ("16.1", True, 9), ("16.2", False, 9)]:
        for _ in range(n):
            a, o = Side("a", A5), Side("b", B5)
            db.game(*((o, a) if red else (a, o)), event="Cup", season=2026)
            db.games[-1]["patch"] = patch
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            found = filters(conn, "a")
    finally:
        engine.dispose()

    # 16.2 alone has 9 games, all blue; the season's blue side has 10
    assert "2026~patches-16.2-16.2" not in {u.value for u in found.unavailable}


def test_last_n_windows_are_listed_with_kind_last(tmp_path: Path) -> None:
    found = _filters_of(tmp_path, [("16.1", "Cup", 12), ("16.2", "Cup", 12)])

    last = {w.value: (w.played, w.kind) for w in found.windows if w.kind == "last"}
    assert last == {"last-5": (5, "last"), "last-10": (10, "last"), "last-20": (20, "last")}


def test_last_n_needs_more_games_than_n(tmp_path: Path) -> None:
    found = _filters_of(tmp_path, [("16.1", "Cup", 12)])

    values = {w.value for w in found.windows} | {u.value for u in found.unavailable}
    assert {"last-5", "last-10"} <= values
    assert "last-20" not in values


# six games in one event: the latest five differ from the season and the event by one game
def test_last_n_one_game_off_a_published_window_is_unavailable(tmp_path: Path) -> None:
    found = _filters_of(tmp_path, [("16.1", "Cup", 6)])

    assert "last-5" not in {w.value for w in found.windows}
    assert ("last-5", 5) in {(u.value, u.played) for u in found.unavailable}


def test_two_events_with_one_slug_keep_one_key_each_for_every_team_and_the_league(
    tmp_path: Path,
) -> None:
    db = BuildDb()
    alpha = Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"])
    beta = Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    gamma = Side("c", ["Camille", "Lee Sin", "Azir", "Ashe", "Lulu"])
    for event, blue, red in [
        ("LEC - Spring 2026", alpha, beta),
        ("LEC - Spring 2026", alpha, beta),
        ("LEC Spring-2026", alpha, beta),
        ("LEC Spring-2026", alpha, beta),
        ("LEC Spring-2026", beta, gamma),
        ("LEC Spring-2026", beta, gamma),
    ]:
        db.game(blue, red, event=event, season=2026)
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            keys = {t: [w.value for w in filters(conn, t).windows] for t in "abc"}
            first = {g["game"] for g in db.games if g["event"] == "LEC - Spring 2026"}
            second = {g["game"] for g in db.games} - first
            found = {
                k: set(conn.execute(select(games.c.game).where(in_window(conn, k))).scalars())
                for k in ("lec-spring-2026", "lec-spring-2-2026")
            }
    finally:
        engine.dispose()

    assert found == {"lec-spring-2026": first, "lec-spring-2-2026": second}
    assert keys["a"] == ["all", "2026", "lec-spring-2-2026", "lec-spring-2026"]  # newest first
    assert keys["b"] == ["all", "2026", "lec-spring-2-2026", "lec-spring-2026"]
    assert keys["c"] == ["all", "2026", "lec-spring-2-2026"]
