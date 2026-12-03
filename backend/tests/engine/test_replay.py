from datetime import UTC, datetime, timedelta
from pathlib import Path

from lol_draft.engine.replay import replay
from support.grid import FakeGrid, FakeTeam, game, tables_of

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def test_likely_list_hits_when_one_role_is_open(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    grid = FakeGrid(tmp_path)
    start = datetime(2026, 2, 1, tzinfo=UTC)
    for i in range(10):
        grid.add("LEC - Spring 2026", start + timedelta(days=i), game(a, b, A5, B5))
    rows = replay(tables_of(grid), 2026, "likely")
    by_number = {r.pick_number: r.hits for r in rows if r.kind == "pick" and r.pick_number}
    # picks 9 and 10 fill the last open role: two champions ever played there
    assert by_number[9].x == by_number[9].n - 1  # the first game has no window yet
    assert by_number[10].x == by_number[10].n - 1
    whole = next(r for r in rows if (r.kind, r.bucket, r.pick_number) == ("pick", "all", None))
    assert whole.hits.n == 100
    assert {r.bucket for r in rows} == {"G1-2", "all"}
    assert all(r.low <= (r.hits.share or 0) <= r.high for r in rows)
