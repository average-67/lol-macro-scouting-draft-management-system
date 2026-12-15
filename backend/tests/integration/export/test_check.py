from pathlib import Path
from typing import TYPE_CHECKING

import pytest
from sqlalchemy import insert, text

from lol_draft.dao import app_schema
from lol_draft.dao.build_store import write
from lol_draft.dao.engine import connect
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


def test_single_game_counts_and_dates_are_published(tmp_app_db: Engine) -> None:
    insert_answer(
        tmp_app_db,
        {"rate": {"x": 1, "n": 1, "unit": "games"}, "played": 1, "when": "2026-01-02"},
    )
    assert scan(tmp_app_db) == []


def test_scan_accepts_a_cell_with_one_spot(tmp_app_db: Engine) -> None:
    insert_map_layer(tmp_app_db, rows=[[17, 0, 0, 0, 0, 1]])
    assert scan(tmp_app_db) == []


def test_scan_catches_a_grid_finer_than_the_stored_one(tmp_app_db: Engine) -> None:
    layer = {"grid": 21, "columns": ["cell", "side", "count"], "rows": [[17, 0, 3]], "names": {}}
    insert_answer(tmp_app_db, {"maps": {"wards": layer}})
    assert [f.rule for f in scan(tmp_app_db)] == ["fine_grid"]


def test_scan_catches_grid_id(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, payload={"note": "2843071"})
    assert scan(tmp_app_db)[0].rule == "grid_id"


def test_a_finding_never_carries_the_value(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, payload={"2843071": {"when": "2026-01-02"}})
    found = scan(tmp_app_db)
    assert {f.rule for f in found} == {"grid_id"}
    assert not any("2843071" in f.where for f in found)


def test_scan_catches_a_forbidden_key(tmp_app_db: Engine) -> None:
    insert_answer(tmp_app_db, {"game_id": "a"})
    assert {f.rule for f in scan(tmp_app_db)} == {"forbidden_column"}


def test_scan_accepts_a_champion_role_label_without_support_count(tmp_app_db: Engine) -> None:
    row = {"champion": "Zed", "usual": "top", "main": "top"}
    with tmp_app_db.begin() as db:
        db.execute(insert(app_schema.champion_roles), [row])
    assert scan(tmp_app_db) == []


def test_scan_reads_a_table_outside_the_schema(tmp_app_db: Engine) -> None:
    with tmp_app_db.begin() as db:
        db.execute(text("CREATE TABLE extra (note VARCHAR, game_id VARCHAR)"))
        db.execute(text("INSERT INTO extra VALUES ('2843071', 'x')"))
    found = {(f.table, f.rule) for f in scan(tmp_app_db)}
    assert found == {("extra", "grid_id"), ("extra", "forbidden_column")}


def test_scan_reads_a_packed_column_outside_the_schema_as_text(tmp_app_db: Engine) -> None:
    with tmp_app_db.begin() as db:
        db.execute(text("CREATE TABLE extra (body BLOB)"))
        db.execute(text("INSERT INTO extra VALUES (:b)"), {"b": app_schema.pack("2843071")})
    assert {(f.table, f.rule) for f in scan(tmp_app_db)} == {("extra", "grid_id")}


def test_workers_find_what_one_process_finds(tmp_app_db: Engine) -> None:
    rows = [{"feature": "x", "team": f"t{n}", "payload": {"note": "2843071"}} for n in range(7)]
    with tmp_app_db.begin() as db:
        db.execute(insert(app_schema.answers), rows)
        db.execute(text("CREATE TABLE extra (note VARCHAR)"))
        db.execute(text("INSERT INTO extra VALUES ('2843071'), ('ok')"))
    path = tmp_app_db.url.database
    tmp_app_db.dispose()
    app = connect(Path(str(path)), read_only=True)
    try:
        alone = scan(app)
        pooled = scan(app, workers=3)
    finally:
        app.dispose()

    assert len(alone) == 8
    assert sorted(pooled, key=repr) == sorted(alone, key=repr)
