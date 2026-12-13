from typing import TYPE_CHECKING

from lol_draft.dao import app_schema
from lol_draft.dao.build_store import write
from lol_draft.dao.counters import CounterDao
from lol_draft.dao.engine import connect
from lol_draft.export.leak.payload import Finding
from lol_draft.export.leak.scan import scan

if TYPE_CHECKING:
    from pathlib import Path


def test_small_groups_sum_k_and_take_the_largest_n(tmp_path: Path) -> None:
    out = tmp_path / "app.duckdb"
    answers = [
        {"role": "top", "enemy": "Gnar", "champion": "Aatrox", "k": 1},
        {"role": "top", "enemy": "Gnar", "champion": "Jax", "k": 1},
        {"role": "mid", "enemy": "Ahri", "champion": "Azir", "k": 1},
    ]
    pair = {"role": "top", "champion": "Aatrox", "opponent": "Gnar", "behind": 0, "total": 0.0}
    slot = {"team": "t", "seq": 1, "role": "top", "k": 1}
    write(
        {
            "role_answers": answers,
            "lane_pairs": [{**pair, "n": 1}],
            "role_slots": [slot],
        },
        out,
        app_schema.metadata,
    )
    counters = CounterDao(connect(out, read_only=True))
    assert counters.small_groups("role_answers", ["role", "enemy"], "k", 2) == 1
    assert counters.small_groups("lane_pairs", ["role", "champion", "opponent"], "n", 2) == 1
    assert counters.small_groups("pairs", ["mate", "role"], "k", 2) == 0
    assert Finding("role_slots", "1 groups", "one_game_group") in scan(connect(out, read_only=True))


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
