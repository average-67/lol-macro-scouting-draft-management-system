from typing import TYPE_CHECKING

from lol_draft.dao import app_schema
from lol_draft.dao.build_store import write
from lol_draft.dao.counters import CounterDao
from lol_draft.dao.engine import connect

if TYPE_CHECKING:
    from pathlib import Path


def test_lineups_read_top_to_support_and_comfort_by_name(tmp_path: Path) -> None:
    out = tmp_path / "app.duckdb"
    lineup = [("support", "e"), ("top", "a"), ("bot", "d"), ("mid", "c"), ("jungle", "b")]
    comfort = ["Zed", "Ahri", "Jinx"]
    write(
        {
            "lineups": [{"team": "t", "role": r, "player": p} for r, p in lineup],
            "team_champions": [
                {"team": "t", "kind": "comfort", "player": "c", "champion": ch} for ch in comfort
            ],
        },
        out,
        app_schema.metadata,
    )
    counters = CounterDao(connect(out, read_only=True))
    assert list(counters.lineup("t")) == ["top", "jungle", "mid", "bot", "support"]
    assert counters.team_champions("t", "comfort") == {"c": ["Ahri", "Jinx", "Zed"]}
