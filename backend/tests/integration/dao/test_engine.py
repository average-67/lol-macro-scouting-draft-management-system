import os
import subprocess
import sys
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from pathlib import Path

DAY = """
import sys
from datetime import UTC, datetime
from pathlib import Path
from sqlalchemy import Date, cast, select
from lol_draft.dao.build_schema import games
from lol_draft.dao.engine import connect

engine = connect(Path(sys.argv[1]), read_only=False)
games.create(engine)
with engine.begin() as db:
    at = datetime(2026, 3, 1, 23, 30, tzinfo=UTC)
    db.execute(games.insert().values(game="g", source="grid", started_at=at))
with engine.connect() as db:
    at, day = db.execute(select(games.c.started_at, cast(games.c.started_at, Date))).one()
print(at.date(), day)
"""


def test_a_game_has_its_utc_day_on_a_machine_in_another_time_zone(tmp_path: Path) -> None:
    done = subprocess.run(  # noqa: S603 (DuckDB reads the machine's zone once per process)
        [sys.executable, "-c", DAY, str(tmp_path / "b.duckdb")],
        env={**os.environ, "TZ": "Asia/Tokyo"},
        capture_output=True,
        text=True,
        check=True,
    )
    assert done.stdout.split() == ["2026-03-01", "2026-03-01"]
