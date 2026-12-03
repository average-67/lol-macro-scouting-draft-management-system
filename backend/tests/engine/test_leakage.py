from datetime import UTC, datetime, timedelta
from pathlib import Path

from lol_draft.engine.board import build_board
from lol_draft.engine.ledger import build_ledger
from lol_draft.engine.macro import build_macro
from lol_draft.engine.report import build_report
from lol_draft.engine.rules import SeriesIn
from lol_draft.engine.strength import strength_line
from lol_draft.engine.tables import Tables
from support.grid import FakeGrid, FakeTeam, game, tables_of

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]
LATER = ["Zed", "Lee Sin", "Azir", "Kalista", "Thresh"]
START = datetime(2026, 2, 1, tzinfo=UTC)
AS_OF = START + timedelta(days=12, hours=12)


def world(root: Path, a: FakeTeam, b: FakeTeam, *, rewrite: bool) -> Tables:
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
    return tables_of(grid)


def views(t: Tables, a: FakeTeam, b: FakeTeam) -> list[str]:
    s = SeriesIn(teams=(a.tid, b.tid), best_of=3, game1_holder=a.tid)
    macro = build_macro(t, a.tid, AS_OF)
    return [
        build_board(t, s, AS_OF).model_dump_json(),
        build_ledger(t, s, AS_OF).model_dump_json(),
        build_report(t, a.tid, AS_OF, opponent=b.tid).model_dump_json(),
        strength_line(t, a.tid, b.tid, AS_OF).model_dump_json(),
        macro.model_dump_json() if macro else "",
    ]


def test_later_games_change_nothing(tmp_path: Path) -> None:
    a, b = FakeTeam.of("Alpha"), FakeTeam.of("Beta")
    same = views(world(tmp_path / "same", a, b, rewrite=False), a, b)
    other = views(world(tmp_path / "other", a, b, rewrite=True), a, b)
    assert same == other
