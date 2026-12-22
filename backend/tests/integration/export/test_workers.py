from typing import TYPE_CHECKING

from lol_draft.export.exporter import Exporter
from support.grid import build_of, two_team_league, unpacked

if TYPE_CHECKING:
    from pathlib import Path


def test_workers_write_the_same_rows_in_the_same_order(tmp_path: Path) -> None:
    engine = build_of(two_team_league(tmp_path / "build"))
    try:
        with engine.connect() as conn:
            one = Exporter(conn).rows_of(workers=1)
        with engine.connect() as conn:
            two = Exporter(conn).rows_of(workers=2)
    finally:
        engine.dispose()
    assert one["answers"]
    assert unpacked(one) == unpacked(two)
