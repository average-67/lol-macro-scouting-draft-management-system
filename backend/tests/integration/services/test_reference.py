from typing import TYPE_CHECKING

from lol_draft.core.evidence import Rate
from lol_draft.schemas.enums import FactCode, GateVerdict, NoteCode, Unit
from lol_draft.schemas.reference import Evaluation
from lol_draft.services import reference
from support.build_db import BuildDb, Side

if TYPE_CHECKING:
    from support.build_db import Connect

A5 = ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"]
B5 = ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"]


def _games(x: int, n: int) -> Rate:
    return Rate(x=x, n=n, unit=Unit.games)


# edge iff the Wilson low of record plus draft is above the Wilson high of the record alone
def test_reference_gate_verdict_rule() -> None:
    record, clear, overlapping = _games(50, 100), _games(80, 100), _games(58, 100)
    assert (record.high, clear.low, overlapping.low) == (0.596, 0.711, 0.482)
    assert reference.verdict(record, clear) == GateVerdict.edge
    assert reference.verdict(record, overlapping) == GateVerdict.nothing
    assert reference.verdict(record, None) == GateVerdict.untested
    assert reference.verdict(_games(0, 0), clear) == GateVerdict.nothing


def test_gate_rows_by_season(connect: Connect) -> None:
    db = BuildDb()
    for season in (2025, 2026):
        for i in range(12):
            db.game(Side("a", A5), Side("b", B5), winner="blue" if i % 3 else "red", season=season)
            db.game(Side("c", B5), Side("b", A5), season=season)
    rows = {r.season: r for r in reference.win_gate(connect(db))}
    assert rows[2025].verdict == GateVerdict.untested  # no earlier season to fit on
    assert rows[2025].record_plus_draft.n == 0
    assert rows[2025].record_only.n > 0
    assert rows[2026].verdict != GateVerdict.untested
    assert rows[2026].record_plus_draft.n == rows[2026].record_only.n


def test_reference_holds_every_fact_and_note(connect: Connect) -> None:
    db = BuildDb()
    db.game(Side("a", A5), Side("b", B5))
    out = reference.build(connect(db), Evaluation(rows=[], by_step=[]))
    assert [f.code for f in out.league_facts] == list(FactCode)
    assert [n.code for n in out.notes] == list(NoteCode)
    assert out.evaluation == []
    assert out.by_step == []
