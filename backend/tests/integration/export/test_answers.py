from typing import TYPE_CHECKING

from sqlalchemy import select

from lol_draft.core.windows import MAX_SPAN
from lol_draft.dao.build_reads import in_window
from lol_draft.dao.build_schema import games
from lol_draft.export.answers import filters
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from pathlib import Path

    from lol_draft.schemas.catalog import Filters


def test_filters_list_patch_event_and_season_with_one_game(tmp_path: Path) -> None:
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

    assert [(entry.value, entry.played) for entry in found.seasons] == [("2026", 2), ("2025", 1)]
    assert [(entry.value, entry.played) for entry in found.events] == [
        ("Common Event", 2),
        ("One Event", 1),
    ]
    assert [(entry.patch, entry.played) for entry in found.patches] == [("16.1", 1), ("16.2", 2)]
    assert [(entry.value, entry.played) for entry in found.windows][:4] == [
        ("all", 3),
        ("2026", 2),
        ("2025", 1),
        ("common-event", 2),
    ]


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


def test_meta_window_stops_at_ten_games_before_an_older_one_game_patch(tmp_path: Path) -> None:
    found = _filters_of(tmp_path, [("16.1", "Cup", 1), ("16.2", "Cup", 10)])

    assert (found.windows[0].value, found.windows[0].played) == ("patches-16.2-16.2", 10)


def test_no_meta_window_under_ten_games(tmp_path: Path) -> None:
    found = _filters_of(tmp_path, [("16.1", "Cup", 4), ("16.2", "Cup", 5)])

    assert found.meta is None
    assert [w.value for w in found.windows] == ["all", "2026", "cup", "last-5"]


A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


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


def test_a_range_with_a_one_game_patch_is_served(tmp_path: Path) -> None:
    windows, unavailable = _where(
        tmp_path,
        [("16.1", "Cup", 10), ("16.2", "Cup", 10), ("16.3", "Cup", 1), ("16.4", "Cup", 10)],
    )

    assert "2026~patches-16.2-16.2" in windows
    assert "2026~patches-16.1-16.2" in windows
    assert "2026~patches-16.2-16.3" in windows
    assert "2026~patches-16.3-16.3" in unavailable  # one game: under the 10-game floor


def test_a_range_longer_than_the_cap_is_unavailable(tmp_path: Path) -> None:
    patches = [(f"16.{i}", "Cup", 12) for i in range(1, MAX_SPAN + 3)]
    windows, unavailable = _where(tmp_path, patches)

    assert f"2026~patches-16.1-16.{MAX_SPAN}" in windows
    assert f"2026~patches-16.1-16.{MAX_SPAN + 1}" in unavailable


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
def test_last_n_is_served_for_every_team(tmp_path: Path) -> None:
    found = _filters_of(tmp_path, [("16.1", "Cup", 6)])

    assert "last-5" in {w.value for w in found.windows}
    assert not {u.value for u in found.unavailable} & {"last-5"}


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
            keys = {
                t: [w.value for w in filters(conn, t).windows if w.kind != "last"] for t in "abc"
            }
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


# the games are one hour apart from 2026-01-10 00:00 UTC: 30 games end on 2026-01-11 05:00
def test_every_window_entry_carries_its_first_and_last_date(tmp_path: Path) -> None:
    found = _filters_of(tmp_path, [("16.1", "Cup", 15), ("16.2", "Cup", 15)])

    dates = {w.value: (w.first, w.last) for w in [*found.windows, *found.unavailable]}
    assert dates["all"] == ("2026-01-10", "2026-01-11")
    assert dates["last-5"] == ("2026-01-11", "2026-01-11")
    assert all(first and last and first <= last for first, last in dates.values())
    assert dates["2026"] == dates["all"]
