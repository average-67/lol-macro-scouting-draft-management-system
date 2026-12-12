from typing import TYPE_CHECKING

from lol_draft.export.answers import filters
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from pathlib import Path

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


# last-N has no matchup or opponent answer, so a cut by opponent that is one game off the
# season's cut by the same opponent is never published beside it: the window is served
def test_last_n_ignores_opponent_cuts_it_never_publishes(tmp_path: Path) -> None:
    db = BuildDb()
    # oldest first; the last five are b, b, c, c, c: three of the four games against c
    for other in ["b"] * 6 + ["c"] + ["b"] * 2 + ["c"] * 3:
        db.game(Side("a", A5), Side(other, B5), event="Cup", season=2026)
    engine = db.write(tmp_path / "build.duckdb")
    try:
        with engine.connect() as conn:
            found = filters(conn, "a")
    finally:
        engine.dispose()

    assert "last-5" in {w.value for w in found.windows}
