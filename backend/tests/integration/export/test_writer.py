from __future__ import annotations

from typing import TYPE_CHECKING

import pytest
from sqlalchemy import func, select

from lol_draft.dao import app_schema
from lol_draft.dao.engine import connect
from lol_draft.export import writer as export_writer
from lol_draft.export.leak.payload import Finding
from lol_draft.export.leak.scan import scan
from lol_draft.export.plan import Shape
from lol_draft.export.privacy.settle import no_single_games
from lol_draft.export.writer import Exporter, FeatureBuild, run
from lol_draft.schemas.enums import Feature
from support.build_db import BuildDb, Side
from support.grid import build_of, two_team_league

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Engine

    from lol_draft.core.part import Part


@pytest.fixture(scope="module")
def synthetic_build_db(tmp_path_factory: pytest.TempPathFactory) -> Engine:
    return build_of(two_team_league(tmp_path_factory.mktemp("build")))


def test_export_round_trip(synthetic_build_db: Engine, tmp_path: Path) -> None:
    manifest = run(synthetic_build_db, tmp_path / "app.duckdb")
    assert manifest.findings == 0
    assert manifest.answers > 0
    app = connect(tmp_path / "app.duckdb", read_only=True)
    assert scan(app) == []
    with app.connect() as db:
        stored = db.execute(select(func.count()).select_from(app_schema.answers)).scalar_one()
    assert stored == manifest.answers
    assert not (tmp_path / "app.tmp").exists()


def test_exporter_drops_smallest_event_answer_slice(tmp_path: Path) -> None:
    db = BuildDb()
    events = (
        ("A Event 2026", (1, 3, 3)),
        ("B Event 2026", (1, 3)),
        ("C Event 2026", (1, 3, 3, 3, 3)),
    )
    for event, numbers in events:
        for i, number in enumerate(numbers):
            db.game(
                Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]),
                Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]),
                number=number,
                series=f"{event}-{i}",
                event=event,
            )
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            exporter = Exporter(conn)

            def synthetic(team: str, window: str, _opponent: str, part: Part) -> object | None:
                if team != "a" or part.key != "game:3":
                    return None
                count = {
                    "2026": 7,
                    "a-event-2026": 2,
                    "b-event-2026": 1,
                    "c-event-2026": 4,
                    "all": 7,
                }.get(window, 0)
                if count < 2:
                    return None
                return {
                    "record": {
                        "games": {"x": count - 1, "n": count, "unit": "games"},
                        "blue": {"x": count - 1, "n": count - 1, "unit": "games"},
                        "red": {"x": 1, "n": 1, "unit": "games"},
                    }
                }

            exporter.features = {
                Feature.objectives: FeatureBuild(synthetic, Shape(windows=True, parts=True))
            }
            rows = exporter.rows_of()
    finally:
        engine.dispose()

    assert not any(
        row["feature"] == Feature.objectives
        and row["team"] == "a"
        and row["window"] == "a-event-2026"
        and row["slice"] == "game:3"
        for row in rows["answers"]
    )
    assert any(
        row["feature"] == Feature.objectives
        and row["team"] == "a"
        and row["window"] == "a-event-2026"
        and row["slice"] == "game:3"
        for row in rows["suppressed"]
    )
    assert any(
        row["feature"] == Feature.objectives
        and row["team"] == "a"
        and row["window"] == "c-event-2026"
        and row["slice"] == "game:3"
        for row in rows["answers"]
    )


def test_export_drops_a_team_with_one_game_in_its_latest_season(tmp_path: Path) -> None:
    db = BuildDb()
    alpha = Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"])
    beta = Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    solo = Side("solo", ["Ornn", "Xin Zhao", "Orianna", "Caitlyn", "Lulu"])
    db.game(alpha, solo)
    db.game(alpha, beta)
    db.game(alpha, beta)
    db.names.update({"a": "Alpha", "b": "Beta", "solo": "One-off"})
    build = db.write(tmp_path / "build.duckdb")
    out = tmp_path / "app.duckdb"
    try:
        manifest = run(build, out)
    finally:
        build.dispose()

    assert manifest.findings == 0
    assert manifest.rows["catalog_teams"] == 2


def test_export_assigns_unique_keys_to_event_names_with_colliding_slugs(tmp_path: Path) -> None:
    db = BuildDb()
    alpha = Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"])
    beta = Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"])
    for event in ("A Event", "A-Event"):
        for _ in range(2):
            db.game(alpha, beta, event=event)
    db.names.update({"a": "Alpha", "b": "Beta"})
    build = db.write(tmp_path / "build.duckdb")
    out = tmp_path / "app.duckdb"
    try:
        manifest = run(build, out)
    finally:
        build.dispose()
    app = connect(out, read_only=True)
    try:
        with app.connect() as conn:
            windows = set(
                conn.execute(
                    select(app_schema.catalog_windows.c.window).where(
                        app_schema.catalog_windows.c.team == "alpha"
                    )
                ).scalars()
            )
    finally:
        app.dispose()

    assert manifest.findings == 0
    assert windows == {"all", "2026", "a-event", "a-event-2"}


def test_a_leaking_export_never_reaches_out(
    synthetic_build_db: Engine, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(Exporter, "_filters", lambda *_: {"note": "2843071"})
    out = tmp_path / "app.duckdb"
    manifest = run(synthetic_build_db, out)
    assert {f.rule for f in manifest.issues} == {"grid_id"}
    assert not out.exists()


@pytest.mark.parametrize("failure", ["finding", "exception"])
def test_failed_export_cleans_its_temp_and_preserves_existing_files(
    synthetic_build_db: Engine, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, failure: str
) -> None:
    out = tmp_path / "app.duckdb"
    other = tmp_path / "app.tmp"
    out.write_text("existing app")
    other.write_text("other work")

    def fail_scan(*_args: object) -> list[Finding]:
        if failure == "exception":
            msg = "scan failed"
            raise RuntimeError(msg)
        return [Finding("answers", "synthetic", "leak")]

    monkeypatch.setattr(export_writer, "scan", fail_scan)
    if failure == "exception":
        with pytest.raises(RuntimeError, match="scan failed"):
            run(synthetic_build_db, out)
    else:
        assert run(synthetic_build_db, out).findings == 1
    assert out.read_text() == "existing app"
    assert other.read_text() == "other work"
    assert set(tmp_path.iterdir()) == {out, other}


def test_a_rate_over_one_game_is_stored_hidden_with_no_counts() -> None:
    one = {"x": 1, "n": 1, "unit": "games"}
    many = {"x": 3, "n": 9, "unit": "games"}
    kept = no_single_games({"one": one, "many": many})
    assert kept == {
        "one": {
            "x": 0,
            "n": 0,
            "unit": "games",
            "hidden": True,
            "low": None,
            "high": None,
            "thin": True,
        },
        "many": many,
    }


def test_a_non_game_rate_from_one_game_is_stored_hidden() -> None:
    one = {"x": 1, "n": 2, "unit": "teamgames", "_game_samples": 1}
    many = {"x": 3, "n": 4, "unit": "teamgames", "_game_samples": 2}

    kept = no_single_games({"one": one, "many": many})

    assert kept == {
        "one": {
            "x": 0,
            "n": 0,
            "unit": "teamgames",
            "hidden": True,
            "low": None,
            "high": None,
            "thin": True,
        },
        "many": {"x": 3, "n": 4, "unit": "teamgames"},
    }


def test_a_one_game_role_lane_is_omitted_from_settled_payload() -> None:
    one = {"role": "mid", "gd15": None, "games": 1}

    assert no_single_games({"roles": [one]}) == {"roles": []}


def test_exporter_drops_a_meta_answer_one_game_off_another_window(tmp_path: Path) -> None:
    db = BuildDb()
    for i in range(11):
        db.game(
            Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]),
            Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]),
            series=f"s{i}",
        )
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            exporter = Exporter(conn)

            def synthetic(team: str, window: str, _opponent: str, part: Part) -> object | None:
                count = {"all": 6, "patches-16.1-16.1": 5}.get(window, 0)
                if team != "a" or part.key or not count:
                    return None
                return {"record": {"games": {"x": 1, "n": count, "unit": "games"}}}

            exporter.features = {Feature.objectives: FeatureBuild(synthetic, Shape(windows=True))}
            rows = exporter.rows_of()
    finally:
        engine.dispose()

    def stored(table: str, window: str) -> bool:
        return any(r["team"] == "a" and r["window"] == window for r in rows[table])

    assert stored("answers", "all")
    assert not stored("answers", "patches-16.1-16.1")
    assert stored("suppressed", "patches-16.1-16.1")


A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


# (event, season, patch, games) of team a against team b
def _rows_of(
    tmp_path: Path,
    games: list[tuple[str, int, str, int]],
    counts: dict[str, int] | None = None,
    withheld: tuple[str, ...] = (),
) -> dict[str, list[dict]]:
    db = BuildDb()
    for event, season, patch, n in games:
        for _ in range(n):
            db.game(Side("a", A5), Side("b", B5), event=event, season=season)
            db.games[-1]["patch"] = patch
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            exporter = Exporter(conn)

            def synthetic(team: str, window: str, _opponent: str, part: Part) -> object | None:
                if team != "a" or part.key or window in withheld:
                    return None
                n = (counts or {}).get(window, 100)
                return {"record": {"games": {"x": 1, "n": n, "unit": "games"}}}

            exporter.features = {
                Feature.filters: exporter.features[Feature.filters],
                Feature.players: FeatureBuild(synthetic, Shape(windows=True)),
                Feature.habits: FeatureBuild(synthetic, Shape(windows=True)),
            }
            return exporter.rows_of()
    finally:
        engine.dispose()


def _stored(rows: dict[str, list[dict]], table: str, window: str, team: str = "a") -> bool:
    return any(r["team"] == team and r["window"] == window for r in rows[table])


SEASON_2026 = [
    ("Cup X 2026", 2026, "16.1", 6),
    ("Cup X 2026", 2026, "16.2", 6),
    ("Cup X 2026", 2026, "16.3", 6),
    ("Cup Y 2026", 2026, "16.2", 6),
]


# the cloud9 case: the meta window (11 games) next to an unrelated window of 10 games
def test_a_window_one_game_off_an_unrelated_window_keeps_its_answers(tmp_path: Path) -> None:
    games = [("Old Cup 2025", 2025, "15.1", 10), ("New Cup 2026", 2026, "16.1", 11)]
    counts = {"patches-16.1-16.1": 11, "old-cup-2025": 10, "2025": 10, "2026": 11}
    rows = _rows_of(tmp_path, games, counts)

    assert _stored(rows, "answers", "patches-16.1-16.1")
    assert not _stored(rows, "suppressed", "patches-16.1-16.1")


# a range inside another with answer counts one game apart: the wider answer is dropped
def test_a_range_answer_one_game_off_a_range_inside_it_is_dropped(tmp_path: Path) -> None:
    counts = {"2026~patches-16.2-16.2": 11, "2026~patches-16.1-16.2": 12}
    rows = _rows_of(tmp_path, SEASON_2026, counts)

    assert _stored(rows, "answers", "2026~patches-16.2-16.2")
    assert not _stored(rows, "answers", "2026~patches-16.1-16.2")
    assert not _stored(rows, "catalog_windows", "2026~patches-16.1-16.2")


def test_every_served_range_is_a_stored_window_with_its_nesting(tmp_path: Path) -> None:
    rows = _rows_of(tmp_path, SEASON_2026)
    windows = {r["window"] for r in rows["catalog_windows"] if r["team"] == "a"}

    assert {"2026~patches-16.2-16.2", "2026~patches-16.1-16.2"} <= windows
    nested = {(r["inner"], r["outer"]) for r in rows["window_nesting"] if r["team"] == "a"}
    assert ("2026~patches-16.2-16.2", "2026~patches-16.1-16.2") in nested
    assert ("2026~patches-16.1-16.2", "2026~patches-16.2-16.2") not in nested


# a window whose draft answers are hidden is not offered: the default must never land on one
def test_a_range_without_its_players_answer_is_not_served(tmp_path: Path) -> None:
    rows = _rows_of(tmp_path, SEASON_2026, withheld=("2026~patches-16.2-16.2",))

    assert not _stored(rows, "catalog_windows", "2026~patches-16.2-16.2")
    assert _stored(rows, "catalog_windows", "2026")
    body = next(
        r["payload"]
        for r in rows["answers"]
        if r["feature"] == Feature.filters and r["team"] == "a"
    )
    assert "2026~patches-16.2-16.2" not in {w["value"] for w in body["windows"]}
    assert "2026~patches-16.2-16.2" in {w["value"] for w in body["unavailable"]}


def _macro_slices(tmp_path: Path, blue: int, red: int) -> tuple[set[str], set[str]]:
    db = BuildDb()
    for i in range(blue + red):
        mine, theirs = Side("a", list("ABCDE")), Side("b", list("FGHIJ"))
        db.game(*((mine, theirs) if i < blue else (theirs, mine)))
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            exporter = Exporter(conn)
            exporter.features = {
                f: exporter.features[f] for f in (Feature.objectives, Feature.economy)
            }
            out = exporter.rows_of()
    finally:
        engine.dispose()
    rows = [r for r in out["answers"] if r["team"] == "a" and r["window"] == "2026" and r["slice"]]
    marks = [r for r in out["suppressed"] if r["team"] == "a" and r["window"] == "2026"]
    assert {r["feature"] for r in rows} <= {Feature.objectives, Feature.economy}
    return {r["slice"] for r in rows}, {r["slice"] for r in marks}


def test_objectives_and_economy_keep_both_sides_when_each_has_two_games(tmp_path: Path) -> None:
    kept, marked = _macro_slices(tmp_path, 4, 2)
    assert (kept, marked) == ({"side:blue", "side:red"}, set())


def test_a_one_game_side_hides_the_other_side_too(tmp_path: Path) -> None:
    # red has 1 game; the whole 4 minus blue 3 would give it back, so blue goes as well
    kept, marked = _macro_slices(tmp_path, 3, 1)
    assert kept == set()
    assert marked == {"side:blue", "side:red"}


def test_a_player_line_over_one_game_is_left_out() -> None:
    lines = [
        {"role": "top", "name": "p1", "games": 1, "cs_min": None},
        {"role": "mid", "name": "p2", "games": 2, "cs_min": 8.0},
    ]
    assert no_single_games({"players": lines}) == {"players": lines[1:]}


def _league_rows(tmp_path: Path) -> dict[str, list[dict]]:
    db = BuildDb()
    for i in range(12):
        db.game(Side("a", A5), Side("b", B5), series=f"s{i}")
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            return Exporter(conn).rows_of()
    finally:
        engine.dispose()


def test_a_last_n_window_has_team_answers_and_none_with_an_opponent(tmp_path: Path) -> None:
    rows = _league_rows(tmp_path)

    assert _stored(rows, "catalog_windows", "last-10")
    features = {
        a["feature"] for a in rows["answers"] if a["team"] == "a" and a["window"] == "last-10"
    }
    assert {Feature.players, Feature.habits, Feature.objectives, Feature.economy} <= features
    assert Feature.matchup not in features
    assert not [a for a in rows["answers"] if a["window"].startswith("last-") and a["opponent"]]


def test_a_last_n_answer_counts_only_n_games(tmp_path: Path) -> None:
    rows = _league_rows(tmp_path)
    habits = next(
        a["payload"]
        for a in rows["answers"]
        if (a["feature"], a["team"], a["window"], a["opponent"], a["slice"])
        == (Feature.habits, "a", "last-10", "", "")
    )

    assert habits["record"]["games"]["n"] == 10


def test_workers_write_the_rows_one_process_writes(tmp_path: Path) -> None:
    db = BuildDb()
    for i in range(6):
        db.game(Side("a", A5), Side("b", B5), event=f"Event {i % 2}", season=2026)
        db.game(Side("b", B5), Side("c", A5), event=f"Event {i % 2}", season=2026)
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            alone = Exporter(conn).rows_of()
        with engine.connect() as conn:
            pooled = Exporter(conn).rows_of(workers=2)
    finally:
        engine.dispose()

    assert pooled == alone
    assert alone["answers"]
