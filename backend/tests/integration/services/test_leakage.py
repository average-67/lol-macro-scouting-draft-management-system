import json
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

from lol_draft.services.draft.counter_rows import draft_rows
from support.build_db import BuildDb, Side
from support.grid import FakeGrid, FakeTeam, build_of, game

if TYPE_CHECKING:
    from pathlib import Path

    from sqlalchemy import Engine

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
LATER = ["Zed", "Lee Sin", "Azir", "Kalista", "Thresh"]
START = datetime(2026, 2, 1, tzinfo=UTC)
AS_OF = START + timedelta(days=12, hours=12)


def world(root: Path, a: FakeTeam, b: FakeTeam, *, rewrite: bool) -> Engine:
    grid = FakeGrid(root)
    for i in range(20):
        later = START + timedelta(days=i) > AS_OF
        picks = LATER if later and rewrite else A5
        winner = "red" if later and rewrite else "blue"
        g = game(
            a,
            b,
            picks,
            B5,
            winner=winner,
            gold_15={"Alptop": 5000.0 + 100 * i},
            gid=f"{3_000_000 + i}",
        )
        grid.add("LEC - Spring 2026", START + timedelta(days=i), g)
    return build_of(grid)


# the draft's stored counters: what the board, ledger and lanes read
def views(build: Engine, a: FakeTeam, b: FakeTeam) -> list[str]:
    slugs = {a.tid: "alpha", b.tid: "beta"}
    with build.connect() as conn:
        return [json.dumps(draft_rows(conn, slugs, AS_OF), sort_keys=True, default=str)]


def test_later_games_change_nothing(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    same = views(world(tmp_path / "same", a, b, rewrite=False), a, b)
    other = views(world(tmp_path / "other", a, b, rewrite=True), a, b)
    assert same == other


def test_champion_roles_keep_rare_champions_as_league_labels(tmp_path: Path) -> None:
    db = BuildDb()
    db.game(
        Side("a", ["Zed", "Vi", "Ahri", "Jinx", "Nami"]),
        Side("b", ["Zed", "Sejuani", "Syndra", "Xayah", "Rakan"]),
    )
    for _ in range(2):
        db.game(
            Side("a", ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]),
            Side("b", ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]),
        )
    build = db.write(tmp_path / "build.duckdb")
    try:
        with build.connect() as conn:
            roles = draft_rows(conn, {})["champion_roles"]
    finally:
        build.dispose()

    by_champion = {row["champion"]: row for row in roles}
    assert by_champion["Zed"] == {"champion": "Zed", "usual": "top", "main": "top"}
    assert by_champion["Aatrox"] == {
        "champion": "Aatrox",
        "usual": "top",
        "main": "top",
    }
