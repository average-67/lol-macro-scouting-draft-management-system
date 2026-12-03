from datetime import UTC, datetime, timedelta
from pathlib import Path

from lol_draft.engine.gate import win_gate
from support.grid import FakeGrid, FakeTeam, game, tables_of

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def test_gate_rows_by_season_without_ids(tmp_path: Path) -> None:
    a, b, c = FakeTeam.of("Alpha"), FakeTeam.of("Beta"), FakeTeam.of("Kappa")
    grid = FakeGrid(tmp_path)
    for year in (2025, 2026):
        start = datetime(year, 2, 1, tzinfo=UTC)
        for i in range(12):
            winner = "blue" if i % 3 else "red"
            grid.add(
                f"LEC - Spring {year}", start + timedelta(days=i), game(a, b, A5, B5, winner=winner)
            )
            grid.add(f"LEC - Spring {year}", start + timedelta(days=i, hours=4), game(c, b, B5, A5))
    t = tables_of(grid)
    rows = {r.season: r for r in win_gate(t)}
    assert rows[2025].record_plus_draft is None  # no earlier season to fit on
    assert rows[2025].record_only.n > 0
    assert rows[2026].record_plus_draft is not None
    assert rows[2026].record_plus_draft.n == rows[2026].record_only.n
    text = " ".join(r.model_dump_json() for r in rows.values())
    ids = {*t.games["game"].to_list(), *t.games["series"].to_list(), a.tid, b.tid, c.tid}
    assert not [i for i in ids if i in text]
