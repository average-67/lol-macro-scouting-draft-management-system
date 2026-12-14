from pathlib import Path
from typing import TYPE_CHECKING

import pytest
from sqlalchemy import insert, text

from lol_draft.dao import app_schema
from lol_draft.dao.build_store import write
from lol_draft.dao.engine import connect
from lol_draft.export.leak import payload as leak_payload
from lol_draft.export.leak import remainders
from lol_draft.export.leak.scan import scan

if TYPE_CHECKING:
    from sqlalchemy import Engine


@pytest.fixture
def tmp_app_db(tmp_path: Path) -> Engine:
    out = tmp_path / "app.duckdb"
    write({}, out, app_schema.metadata)
    return connect(out, read_only=False)


def insert_answer(app: Engine, payload: object) -> None:
    with app.begin() as db:
        db.execute(insert(app_schema.answers), [{"feature": "x", "payload": payload}])


def insert_map_layer(app: Engine, rows: list[list[int]]) -> None:
    columns = ["cell", "champion", "role", "side", "minute", "count"]
    layer = {"grid": 20, "columns": columns, "rows": rows, "names": {}}
    insert_answer(app, {"maps": {"wards": layer}})


def test_an_empty_database_passes(tmp_app_db: Engine) -> None:
    assert scan(tmp_app_db) == []


def test_scan_catches_one_game_group(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, payload={"rate": {"x": 1, "n": 1, "unit": "games"}})
    assert [f.rule for f in scan(tmp_app_db)] == ["one_game_group"]


def test_scan_catches_a_filter_value_below_the_floor(
    tmp_app_db: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(leak_payload, "MIN_GAMES", 3)
    insert_answer(tmp_app_db, {"seasons": [{"value": "2025", "played": 2}]})
    assert [f.rule for f in scan(tmp_app_db)] == ["one_game_group"]


def test_scan_catches_thin_cell(tmp_app_db: Engine) -> None:
    insert_map_layer(tmp_app_db, rows=[[17, 0, 0, 0, 0, 3]])
    assert scan(tmp_app_db)[0].rule == "thin_cell"


def test_scan_catches_grid_id(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, payload={"note": "2843071"})
    assert scan(tmp_app_db)[0].rule == "grid_id"


def test_a_finding_never_carries_the_value(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, payload={"2843071": {"when": "2026-01-02"}})
    found = scan(tmp_app_db)
    assert {f.rule for f in found} == {"grid_id", "date"}
    assert not any("2843071" in f.where or "2026-01-02" in f.where for f in found)


def test_scan_catches_a_forbidden_key_and_a_one_game_cut(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, {"game_id": "a", "by_game": {"5": {"played": 1}}})
    assert {f.rule for f in scan(tmp_app_db)} == {"forbidden_column", "one_game_group"}


def test_scan_catches_a_one_game_counter_group(tmp_app_db: Engine) -> None:
    row = {"team": "t", "kind": "pick", "phase": 1, "role": "top", "champion": "Zed", "k": 1}
    with tmp_app_db.begin() as db:
        db.execute(insert(app_schema.team_draft), [{**row, "games": 1}])
    assert {f.rule for f in scan(tmp_app_db)} == {"one_game_group"}


def test_scan_accepts_a_champion_role_label_without_support_count(tmp_app_db: Engine) -> None:
    row = {"champion": "Zed", "usual": "top", "main": "top"}
    with tmp_app_db.begin() as db:
        db.execute(insert(app_schema.champion_roles), [row])
    assert scan(tmp_app_db) == []


def test_scan_reads_a_table_outside_the_schema(tmp_app_db: Engine) -> None:
    with tmp_app_db.begin() as db:
        db.execute(text("CREATE TABLE extra (note VARCHAR, started_at VARCHAR)"))
        db.execute(text("INSERT INTO extra VALUES ('2843071', 'x')"))
    found = {(f.table, f.rule) for f in scan(tmp_app_db)}
    assert found == {("extra", "grid_id"), ("extra", "forbidden_column")}


def test_scan_reads_a_packed_column_outside_the_schema_as_text(tmp_app_db: Engine) -> None:
    with tmp_app_db.begin() as db:
        db.execute(text("CREATE TABLE extra (body BLOB)"))
        db.execute(text("INSERT INTO extra VALUES (:b)"), {"b": app_schema.pack("2843071")})
    assert {(f.table, f.rule) for f in scan(tmp_app_db)} == {("extra", "grid_id")}


def test_scan_accepts_a_hidden_rate_only_without_counts(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, payload={"rate": {"x": 0, "n": 0, "unit": "games", "hidden": True}})
    assert scan(tmp_app_db) == []


def test_scan_catches_a_hidden_rate_with_counts(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, payload={"rate": {"x": 3, "n": 9, "unit": "games", "hidden": True}})
    assert [f.rule for f in scan(tmp_app_db)] == ["hidden_with_counts"]


def test_scan_catches_a_date_typed_column_of_any_table(tmp_app_db: Engine) -> None:
    with tmp_app_db.begin() as db:
        db.execute(text("CREATE TABLE extra (seen TIMESTAMP, day DATE)"))
    assert {(f.where, f.rule) for f in scan(tmp_app_db)} == {("seen", "date"), ("day", "date")}


def test_scan_flags_a_meta_answer_one_game_off_another_window() -> None:
    def row(window: str, n: int) -> dict[str, object]:
        record = {"games": {"x": 1, "n": n, "unit": "games"}}
        record |= {
            side: {"x": 0, "n": n // 2 if side == "blue" else n - n // 2, "unit": "games"}
            for side in ("blue", "red")
        }
        return {
            "feature": "objectives",
            "team": "a",
            "window": window,
            "opponent": "",
            "slice": "",
            "payload": {"record": record},
        }

    found = remainders.answer_remainders([row("2026", 12), row("patches-16.1-16.2", 11)])

    assert [(f.where, f.rule) for f in found] == [
        ("objectives/a//patches-16.1-16.2/", "one_game_remainder")
    ]


def test_workers_find_what_one_process_finds(tmp_app_db: Engine) -> None:
    rows = [
        {
            "feature": "x",
            "team": f"t{n}",
            "payload": {"rate": {"x": 1, "n": n % 3, "unit": "games"}},
        }
        for n in range(7)
    ]
    with tmp_app_db.begin() as db:
        db.execute(insert(app_schema.answers), rows)
        db.execute(text("CREATE TABLE extra (note VARCHAR)"))
        db.execute(text("INSERT INTO extra VALUES ('2843071'), ('ok'), ('2026-01-02')"))
    path = tmp_app_db.url.database
    tmp_app_db.dispose()
    app = connect(Path(str(path)), read_only=True)
    try:
        alone = scan(app)
        pooled = scan(app, workers=3)
    finally:
        app.dispose()

    assert len(alone) == 4
    assert sorted(pooled, key=repr) == sorted(alone, key=repr)


def test_scan_catches_a_season_one_game_over_its_events(tmp_app_db: Engine) -> None:
    rows = [
        {"team": "a", "window": w, "games": n}
        for w, n in (("all", 10), ("2026", 10), ("x-2026", 9))
    ]
    with tmp_app_db.begin() as db:
        db.execute(insert(app_schema.catalog_windows), rows)
    assert [(f.table, f.where, f.rule) for f in scan(tmp_app_db)] == [
        ("catalog_windows", "a/2026", "one_game_remainder")
    ]
